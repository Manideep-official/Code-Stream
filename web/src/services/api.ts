import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios'
import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from '../utils/authStorage'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

class ApiClient {
  private client: AxiosInstance
  private isRefreshing = false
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
        if (token && config.headers) {
          config.headers.Authorization = `Bearer ${token}`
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
          url.includes('/auth/token/refresh/')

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

            const response = await axios.post(
              `${API_BASE_URL}/auth/token/refresh/`,
              { refresh: refreshToken },
              { withCredentials: true }
            )

            const { access, refresh } = response.data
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
            if (
              typeof window !== 'undefined' &&
              !window.location.pathname.startsWith('/login') &&
              !window.location.pathname.startsWith('/register') &&
              !window.location.pathname.startsWith('/forgot-password')
            ) {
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

  async register(data: { email: string; password: string; password_confirm: string; first_name?: string; last_name?: string }) {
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
    const response = await this.client.post('/auth/token/refresh/', { refresh: refreshToken })
    return response.data
  }

  async getCurrentUser() {
    const response = await this.client.get('/auth/users/me/')
    return response.data
  }

  async updateProfile(data: Partial<{ first_name: string; last_name: string; bio: string; avatar: string; country: string; phone: string; preferences: Record<string, unknown> }>) {
    const response = await this.client.patch('/auth/users/update_me/', data)
    return response.data
  }

  async changePassword(data: { old_password: string; new_password: string; new_password_confirm: string }) {
    const response = await this.client.post('/auth/change_password/', data)
    return response.data
  }

  async completeSocialLogin(data: { provider: string; code: string; state?: string }) {
    const response = await this.client.post('/auth/social/complete/', data)
    return response.data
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

  async updatePlaybackProgress(lessonId: number, positionSeconds: number, watchTimeDelta = 0) {
    const response = await this.client.post('/media/playback/heartbeat/', {
      lesson_id: lessonId,
      position_seconds: positionSeconds,
      watch_time_delta: watchTimeDelta,
    })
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

  // Resource download
  async downloadResource(resourceId: number) {
    const response = await this.client.get(`/courses/resources/${resourceId}/download/`)
    return response.data
  }

  // Course / Module / Lesson CRUD (Instructor & Admin)
  async createCourse(data: Record<string, unknown>) {
    const response = await this.client.post('/courses/courses/', data)
    return response.data
  }

  async updateCourse(slug: string, data: Record<string, unknown>) {
    const response = await this.client.patch(`/courses/courses/${slug}/`, data)
    return response.data
  }

  async deleteCourse(slug: string) {
    const response = await this.client.delete(`/courses/courses/${slug}/`)
    return response.data
  }

  async createModule(data: Record<string, unknown>) {
    const response = await this.client.post('/courses/modules/', data)
    return response.data
  }

  async deleteModule(id: number) {
    const response = await this.client.delete(`/courses/modules/${id}/`)
    return response.data
  }

  async createLesson(data: Record<string, unknown>) {
    const response = await this.client.post('/courses/lessons/', data)
    return response.data
  }

  async deleteLesson(id: number) {
    const response = await this.client.delete(`/courses/lessons/${id}/`)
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

  // Enrollment endpoints
  async getMyEnrollments() {
    const response = await this.client.get('/courses/enrollments/')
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

  // Health check
  async healthCheck() {
    const response = await this.client.get('/health/')
    return response.data
  }

  // Admin endpoints
  async getUserStats() {
    const response = await this.client.get('/auth/users/stats/')
    return response.data
  }

  async getUsers(params?: Record<string, unknown>) {
    const response = await this.client.get('/auth/users/', { params })
    return response.data
  }

  async adminUpdateUser(id: number, data: { role?: string; is_active?: boolean }) {
    const response = await this.client.patch(`/auth/users/${id}/admin_update/`, data)
    return response.data
  }

  async toggleUserSubscription(id: number) {
    const response = await this.client.post(`/auth/users/${id}/toggle_subscription/`)
    return response.data
  }

  async deleteAccount(password: string) {
    const response = await this.client.post('/auth/delete_account/', { password })
    return response.data
  }

  async resendVerification(email?: string) {
    const response = await this.client.post('/auth/resend_verification/', { email })
    return response.data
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
  admin: {
    stats: ['admin', 'stats'] as const,
    users: ['admin', 'users'] as const,
  },
  progress: {
    list: ['progress', 'list'] as const,
    continueWatching: ['progress', 'continueWatching'] as const,
  },
} as const