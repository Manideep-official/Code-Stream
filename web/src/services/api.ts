import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios'
import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from '../utils/authStorage'

const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '')
const DEVICE_ID_KEY = 'codestream_device_id'

function getDeviceId(): string {
  if (typeof window === 'undefined') return 'ssr'
  try {
    let existing = localStorage.getItem(DEVICE_ID_KEY)
    if (!existing) {
      existing = `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem(DEVICE_ID_KEY, existing)
    }
    return existing
  } catch {
    return 'web-ephemeral'
  }
}

class ApiClient {
  private client: AxiosInstance
  private isRefreshing = false
  private refreshPromise: Promise<{ access: string; refresh?: string }> | null = null
  private failedQueue: Array<{
    resolve: (value: unknown) => void
    reject: (reason: unknown) => void
  }> = []

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      withCredentials: true, // For HttpOnly cookies
    })

    this.setupInterceptors()
  }

  private setupInterceptors() {
    // Request interceptor - add access token
    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        const token = await getAccessToken()
        if (config.headers) {
          config.headers['X-Device-Id'] = getDeviceId()
          if (token) {
            config.headers.Authorization = `Bearer ${token}`
          }
        }
        return config
      },
      (error) => Promise.reject(error)
    )

    // Response interceptor - handle token refresh
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }
        const url = originalRequest?.url || ''
        const isAuthEndpoint =
          url.includes('/auth/token/') ||
          url.includes('/auth/register/') ||
          url.includes('/auth/token/refresh/') ||
          url.includes('/auth/change_password/') ||
          url.includes('/auth/delete_account/')

        if (error.response?.status === 401 && !originalRequest?._retry && !isAuthEndpoint) {
          if (this.isRefreshing) {
            // Queue the request until refresh completes
            return new Promise((resolve, reject) => {
              this.failedQueue.push({ resolve, reject })
            }).then((token) => {
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${token}`
              }
              return this.client(originalRequest)
            }).catch((err) => Promise.reject(err))
          }

          originalRequest._retry = true
          this.isRefreshing = true

          try {
            const refreshToken = await this.getRefreshToken()
            if (!refreshToken) throw new Error('No refresh token')

            const { access, refresh } = await this.refreshAccessToken(refreshToken)
            await saveTokens(access, refresh || refreshToken)

            this.processQueue(access, null)

            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${access}`
            }
            return this.client(originalRequest)
          } catch (refreshError) {
            this.processQueue(null, refreshError)
            await clearTokens()
            // Redirect to login only if not already on an auth page
            const path = typeof window !== 'undefined' ? window.location.pathname : ''
            const isAuthPage =
              path.startsWith('/login') ||
              path.startsWith('/register') ||
              path.startsWith('/forgot-password') ||
              path.startsWith('/reset-password') ||
              path.startsWith('/verify-email') ||
              path.startsWith('/auth/callback')
            if (typeof window !== 'undefined' && !isAuthPage) {
              window.location.href = '/login'
            }
            return Promise.reject(refreshError)
          } finally {
            this.isRefreshing = false
          }
        }

        return Promise.reject(error)
      }
    )
  }

  private async getRefreshToken(): Promise<string | null> {
    return await getRefreshToken()
  }

  private processQueue(token: string | null, error: unknown) {
    this.failedQueue.forEach(({ resolve, reject }) => {
      if (error) {
        reject(error)
      } else {
        resolve(token)
      }
    })
    this.failedQueue = []
  }

  // Auth endpoints
  async login(email: string, password: string) {
    const response = await this.client.post('/auth/token/', { email, password })
    const data = response.data
    if (data?.access) {
      await saveTokens(data.access, data.refresh)
    }
    return {
      success: true,
      data,
      access: data.access,
      refresh: data.refresh,
      user: data.user,
    }
  }

  async register(data: {
    email: string
    password: string
    password_confirm: string
    first_name: string
    last_name: string
    phone: string
    email_verification_token: string
  }) {
    const response = await this.client.post('/auth/register/', data)
    const resData = response.data
    const tokenData = resData?.data || resData
    if (tokenData?.access) {
      await saveTokens(tokenData.access, tokenData.refresh)
    }
    return resData
  }

  async logout(refreshToken: string) {
    const response = await this.client.post('/auth/logout/', { refresh: refreshToken })
    return response.data
  }

  async refreshAccessToken(refreshToken: string) {
    if (this.refreshPromise) {
      return this.refreshPromise
    }
    this.refreshPromise = axios
      .post(`${API_BASE_URL}/auth/token/refresh/`, { refresh: refreshToken }, { withCredentials: true })
      .then((res) => res.data)
      .finally(() => {
        this.refreshPromise = null
      })
    return this.refreshPromise
  }

  async getCurrentUser() {
    const response = await this.client.get('/auth/users/me/')
    return response.data
  }

  async updateProfile(data: { preferences: Record<string, unknown> }) {
    const response = await this.client.patch('/auth/users/update_me/', data)
    return response.data
  }

  async changePassword(data: { old_password: string; new_password: string; new_password_confirm: string }) {
    const response = await this.client.post('/auth/change_password/', data)
    const resData = response.data
    const tokenData = resData?.data || resData
    if (tokenData?.access) {
      await saveTokens(tokenData.access, tokenData.refresh)
    }
    return resData
  }

  async completeSocialLogin(data: { provider: string; code: string; state?: string }) {
    const response = await this.client.post('/auth/social/complete/', data)
    const resData = response.data
    const tokenData = resData?.data || resData
    if (tokenData?.access) {
      await saveTokens(tokenData.access, tokenData.refresh)
    }
    return resData
  }

  async releaseStreamSlot() {
    try {
      await this.client.post('/media/stream/release/')
    } catch {
      // Ignore cleanup failures during logout/unload
    }
  }

  // Subscription endpoints
  async getPlans() {
    const response = await this.client.get('/subscriptions/plans/')
    return response.data
  }

  async getCurrentSubscription() {
    const response = await this.client.get('/subscriptions/current/')
    return response.data
  }

  async getSubscriptionHistory() {
    const response = await this.client.get('/subscriptions/history/')
    return response.data
  }

  async getMyBillingEvents() {
    const response = await this.client.get('/subscriptions/my_events/')
    return response.data
  }

  async createCheckoutSession(planId: number, successUrl?: string, cancelUrl?: string) {
    const response = await this.client.post('/subscriptions/create_checkout/', {
      plan_id: planId,
      success_url: successUrl,
      cancel_url: cancelUrl,
    })
    return response.data
  }

  async getCustomerPortalUrl(returnUrl?: string) {
    const response = await this.client.post('/subscriptions/customer_portal/', {
      return_url: returnUrl,
    })
    return response.data
  }

  async cancelSubscription() {
    const response = await this.client.post('/subscriptions/cancel/')
    return response.data
  }

  async reactivateSubscription() {
    const response = await this.client.post('/subscriptions/reactivate/')
    return response.data
  }

  // Course endpoints
  async getCourses(params?: {
    language?: string
    level?: string
    tag?: string
    instructor?: string
    search?: string
    ordering?: string
    page?: number
    page_size?: number
  }) {
    const response = await this.client.get('/courses/courses/', { params })
    return response.data
  }

  async getCourse(slug: string) {
    const response = await this.client.get(`/courses/courses/${slug}/`)
    return response.data
  }

  async getCourseCurriculum(slug: string) {
    const response = await this.client.get(`/courses/courses/${slug}/curriculum/`)
    return response.data
  }

  async enrollInCourse(slug: string) {
    const response = await this.client.post(`/courses/courses/${slug}/enroll/`)
    return response.data
  }

  async getMyProgress(slug: string) {
    const response = await this.client.get(`/courses/courses/${slug}/my_progress/`)
    return response.data
  }

  async getLessonStreamUrl(lessonId: number, expireMinutes = 120) {
    const response = await this.client.post('/media/stream/get_stream_url/', {
      lesson_id: lessonId,
      expire_minutes: expireMinutes,
    })
    return response.data
  }

  async updatePlaybackProgress(lessonId: number, positionSeconds: number, watchTimeDelta = 0, durationSeconds?: number) {
    const payload: Record<string, number> = {
      lesson_id: lessonId,
      position_seconds: positionSeconds,
      watch_time_delta: watchTimeDelta,
    }
    if (durationSeconds && durationSeconds > 0) {
      payload.duration_seconds = Math.floor(durationSeconds)
    }
    const response = await this.client.post('/media/playback/heartbeat/', payload)
    return response.data
  }

  async markLessonComplete(lessonId: number) {
    const response = await this.client.post('/media/playback/complete/', {
      lesson_id: lessonId,
    })
    return response.data
  }

  // Progress endpoints
  async getAllProgress() {
    const response = await this.client.get('/courses/progress/')
    return response.data
  }

  async getContinueWatching() {
    const response = await this.client.get('/courses/progress/continue_watching/')
    return response.data
  }

  // Resource download (supports real file blob OR JSON starter payload)
  async downloadResource(resourceId: number) {
    const response = await this.client.get(`/courses/resources/${resourceId}/download/`, {
      responseType: 'blob',
    })
    const contentType = String(response.headers['content-type'] || '')
    if (contentType.includes('application/json')) {
      const text = await (response.data as Blob).text()
      return JSON.parse(text)
    }
    const disposition = response.headers['content-disposition'] || ''
    const match = disposition.match(/filename="?([^"]+)"?/)
    return {
      success: true,
      blob: response.data as Blob,
      filename: match ? match[1] : `resource-${resourceId}`,
    }
  }

  async getLessonResources(lessonId: number) {
    const response = await this.client.get('/courses/resources/', { params: { lesson: lessonId } })
    return response.data
  }

  async getLessons(moduleId?: number) {
    const response = await this.client.get('/courses/lessons/', {
      params: moduleId ? { module: moduleId } : undefined,
    })
    return response.data
  }

  async getModules(courseId?: number) {
    const response = await this.client.get('/courses/modules/', {
      params: courseId ? { course: courseId } : undefined,
    })
    return response.data
  }

  // Certificate endpoints
  async getCertificates() {
    const response = await this.client.get('/courses/certificates/')
    return response.data
  }

  async verifyCertificate(certificateId: string) {
    const response = await this.client.get('/courses/certificates/verify/', {
      params: { certificate_id: certificateId },
    })
    return response.data
  }

  getCertificateDownloadUrl(certificateId: string | number) {
    return `${API_BASE_URL}/courses/certificates/${encodeURIComponent(String(certificateId))}/download/`
  }

  // Enrollment endpoints
  async getMyEnrollments() {
    const response = await this.client.get('/courses/enrollments/')
    return response.data
  }

  // Quiz endpoints
  async getQuizzes() {
    const response = await this.client.get('/courses/quizzes/')
    return response.data
  }

  async getQuizAttempts(quizId: number) {
    const response = await this.client.get(`/courses/quizzes/${quizId}/attempts/`)
    return response.data
  }

  async getMyQuizAttempts() {
    const response = await this.client.get('/courses/quizzes/my_attempts/')
    return response.data
  }

  // Student doubts endpoints
  async getLessonDoubts(lessonId?: number) {
    const response = await this.client.get('/courses/doubts/', {
      params: lessonId ? { lesson: lessonId } : undefined,
    })
    return response.data
  }

  async submitLessonDoubt(lessonId: number, question: string) {
    const response = await this.client.post('/courses/doubts/', {
      lesson: lessonId,
      question,
    })
    return response.data
  }

  // Local Dev Outbox (DEBUG / LOCAL_MODE only)
  async getDevOutbox(email?: string) {
    const response = await this.client.get('/auth/dev-outbox/', {
      params: email ? { email } : undefined,
    })
    return response.data
  }

  async clearDevOutbox() {
    const response = await this.client.delete('/auth/dev-outbox/')
    return response.data
  }

  // Quiz endpoints
  async startQuizAttempt(quizId: number) {
    const response = await this.client.post(`/courses/quizzes/${quizId}/attempt/`)
    return response.data
  }

  async submitQuizAttempt(quizId: number, answers: Record<string, unknown>, timeSpentSeconds = 0) {
    const response = await this.client.post(`/courses/quizzes/${quizId}/submit/`, {
      answers,
      time_spent_seconds: timeSpentSeconds,
    })
    return response.data
  }

  // Code Playground endpoints (proxied through Django to isolated CompileBox EC2)
  async getPlaygroundHealth() {
    const response = await this.client.get('/playground/health/')
    return response.data
  }

  async getPlaygroundLanguages() {
    const response = await this.client.get('/playground/languages/')
    return response.data
  }

  async runPlaygroundCode(payload: {
    language: string
    code: string
    stdin?: string
    timeout_ms?: number
  }) {
    const response = await this.client.post('/playground/run/', payload)
    return response.data
  }

  // Health check
  async healthCheck() {
    const response = await this.client.get('/health/')
    return response.data
  }

  async deleteAccount(password: string) {
    const response = await this.client.post('/auth/delete_account/', { password })
    return response.data
  }

  async getDeletionRequest() {
    const response = await this.client.get('/auth/deletion-request/')
    return response.data
  }

  async submitDeletionRequest(payload: {
    reason: string
    experience_rating: string
    would_return: string
    additional_feedback?: string
  }) {
    const response = await this.client.post('/auth/deletion-request/', payload)
    return response.data
  }

  async resendVerification(email?: string) {
    const response = await this.client.post('/auth/resend_verification/', { email })
    return response.data
  }

  async sendOtp(email: string, purpose: 'signup_verify' | 'verify_email' | 'password_reset' | 'login_otp') {
    const response = await this.client.post('/auth/otp/send/', {
      email: email.trim().toLowerCase(),
      purpose,
    })
    return response.data
  }

  async verifyOtp(email: string, otp: string, purpose: 'signup_verify' | 'verify_email' | 'password_reset' | 'login_otp') {
    const response = await this.client.post('/auth/otp/verify/', {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
      purpose,
    })
    const resData = response.data
    const tokenData = resData?.data
    if (purpose === 'login_otp' && tokenData?.access) {
      await saveTokens(tokenData.access, tokenData.refresh)
    }
    return resData
  }

  async firebaseGoogleLogin(idToken: string) {
    const response = await this.client.post('/auth/social/firebase/', {
      id_token: idToken,
    })
    const resData = response.data
    const tokenData = resData?.data
    if (tokenData?.access) {
      await saveTokens(tokenData.access, tokenData.refresh)
    }
    return resData
  }

  // Generic methods
  async get<T = any>(url: string, params?: Record<string, unknown>): Promise<T> {
    const response = await this.client.get<T>(url, { params })
    return response.data
  }

  async post<T = any>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.post<T>(url, data)
    return response.data
  }

  async patch<T = any>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.patch<T>(url, data)
    return response.data
  }

  async delete<T = any>(url: string): Promise<T> {
    const response = await this.client.delete<T>(url)
    return response.data
  }
}

export const api = new ApiClient()

// React Query keys
export const queryKeys = {
  auth: {
    me: ['auth', 'me'] as const,
  },
  subscriptions: {
    plans: ['subscriptions', 'plans'] as const,
    current: ['subscriptions', 'current'] as const,
    history: ['subscriptions', 'history'] as const,
  },
  courses: {
    list: (params?: Record<string, unknown>) => ['courses', 'list', params] as const,
    detail: (slug: string) => ['courses', 'detail', slug] as const,
    curriculum: (slug: string) => ['courses', 'curriculum', slug] as const,
    myProgress: (slug: string) => ['courses', 'myProgress', slug] as const,
    continueWatching: ['courses', 'continueWatching'] as const,
  },
  enrollments: {
    list: ['enrollments', 'list'] as const,
  },
  certificates: {
    list: ['certificates', 'list'] as const,
    verify: (id: string) => ['certificates', 'verify', id] as const,
  },
  progress: {
    list: ['progress', 'list'] as const,
    continueWatching: ['progress', 'continueWatching'] as const,
  },
} as const