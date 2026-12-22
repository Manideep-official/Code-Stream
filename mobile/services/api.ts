import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios'
import * as SecureStore from 'expo-secure-store'
import { API_BASE_URL } from '../constants/config'
import type {
  ApiResponse,
  LoginResponse,
  RegisterResponse,
  RegisterData,
  RefreshTokenResponse,
  UserProfile,
  SubscriptionPlan,
  Subscription,
  Course,
  Module,
  Lesson,
  Quiz,
  QuizAttempt,
  UserProgress,
  Certificate,
  CourseEnrollment,
} from './apiTypes'

const ACCESS_TOKEN_KEY = 'cs_access_token'
const REFRESH_TOKEN_KEY = 'cs_refresh_token'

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
      withCredentials: true,
    })

    this.setupInterceptors()
  }

  private setupInterceptors() {
    // Request interceptor - add access token
    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        const token = await this.getAccessToken()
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

        if (error.response?.status === 401 && !originalRequest._retry) {
          if (this.isRefreshing) {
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
            await this.saveTokens(access, refresh || refreshToken)

            this.processQueue(access, null)

            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${access}`
            }
            return this.client(originalRequest)
          } catch (refreshError) {
            this.processQueue(null, refreshError)
            await this.clearTokens()
            return Promise.reject(refreshError)
          } finally {
            this.isRefreshing = false
          }
        }

        return Promise.reject(error)
      }
    )
  }

  private async getAccessToken(): Promise<string | null> {
    return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY)
  }

  private async getRefreshToken(): Promise<string | null> {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY)
  }

  private async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    })
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    })
  }

  private async clearTokens(): Promise<void> {
    await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY)
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY)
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
  async login(email: string, password: string): Promise<ApiResponse<LoginResponse>> {
    const response = await this.client.post('/auth/token/', { email, password })
    return response.data
  }

  async register(data: RegisterData): Promise<ApiResponse<RegisterResponse>> {
    const response = await this.client.post('/auth/register/', data)
    return response.data
  }

  async logout(refreshToken: string): Promise<ApiResponse<{ message: string }>> {
    const response = await this.client.post('/auth/logout/', { refresh: refreshToken })
    return response.data
  }

  async refreshAccessToken(refreshToken: string): Promise<ApiResponse<RefreshTokenResponse>> {
    const response = await this.client.post('/auth/token/refresh/', { refresh: refreshToken })
    return response.data
  }

  async getCurrentUser(): Promise<ApiResponse<UserProfile>> {
    const response = await this.client.get('/auth/users/me/')
    return response.data
  }

  async updateProfile(data: Partial<{ first_name: string; last_name: string; bio: string; avatar: string; country: string; phone: string; preferences: Record<string, unknown> }>): Promise<ApiResponse<UserProfile>> {
    const response = await this.client.patch('/auth/users/update_me/', data)
    return response.data
  }

  async changePassword(data: { old_password: string; new_password: string; new_password_confirm: string }): Promise<ApiResponse<{ message: string }>> {
    const response = await this.client.post('/auth/change_password/', data)
    return response.data
  }

  async completeSocialLogin(data: { provider: string; code: string; state?: string }): Promise<ApiResponse<LoginResponse>> {
    const response = await this.client.post('/auth/social/complete/', data)
    return response.data
  }

  // Subscription endpoints
  async getPlans(): Promise<ApiResponse<SubscriptionPlan[]>> {
    const response = await this.client.get('/subscriptions/plans/')
    return response.data
  }

  async getCurrentSubscription(): Promise<ApiResponse<Subscription>> {
    const response = await this.client.get('/subscriptions/current/')
    return response.data
  }

  async getSubscriptionHistory(): Promise<ApiResponse<Subscription[]>> {
    const response = await this.client.get('/subscriptions/history/')
    return response.data
  }

  async getMyBillingEvents() {
    const response = await this.client.get('/subscriptions/my_events/')
    return response.data
  }

  async createCheckoutSession(planId: number, successUrl?: string, cancelUrl?: string): Promise<ApiResponse<{ session_id: string; url: string }>> {
    const response = await this.client.post('/subscriptions/create_checkout/', {
      plan_id: planId,
      success_url: successUrl,
      cancel_url: cancelUrl,
    })
    return response.data
  }

  async getCustomerPortalUrl(returnUrl?: string): Promise<ApiResponse<{ url: string }>> {
    const response = await this.client.post('/subscriptions/customer_portal/', {
      return_url: returnUrl,
    })
    return response.data
  }

  async cancelSubscription(): Promise<ApiResponse<{ message: string }>> {
    const response = await this.client.post('/subscriptions/cancel/')
    return response.data
  }

  async reactivateSubscription(): Promise<ApiResponse<Subscription>> {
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
    const response = await this.client.post(`/courses/lessons/${lessonId}/progress/`, {
      position_seconds: positionSeconds,
      watch_time_delta: watchTimeDelta,
    })
    return response.data
  }

  // Progress endpoints
  async getContinueWatching() {
    const response = await this.client.get('/courses/progress/continue_watching/')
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

  getCertificateDownloadUrl(certificateId: number) {
    return `${API_BASE_URL}/courses/certificates/${certificateId}/download/`
  }

  // Quiz history
  async getMyQuizAttempts() {
    const response = await this.client.get('/courses/quizzes/my_attempts/')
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

  // Generic methods
  async get<T>(url: string, params?: Record<string, unknown>) {
    const response = await this.client.get<T>(url, { params })
    return response.data
  }

  async post<T>(url: string, data?: unknown) {
    const response = await this.client.post<T>(url, data)
    return response.data
  }

  async patch<T>(url: string, data?: unknown) {
    const response = await this.client.patch<T>(url, data)
    return response.data
  }

  async delete<T>(url: string) {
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
    continueWatching: ['progress', 'continueWatching'] as const,
  },
} as const