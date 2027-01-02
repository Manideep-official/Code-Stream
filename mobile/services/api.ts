import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios'
import { APP_CONFIG } from '../constants/config'
import {
  getAccessToken,
  getRefreshToken,
  saveTokens,
  clearTokens,
  getDeviceId,
} from './storage'
import type { ApiEnvelope, User } from '../types'

class MobileApiClient {
  private client: AxiosInstance
  private isRefreshing = false
  private refreshPromise: Promise<{ access: string; refresh?: string }> | null = null
  private failedQueue: Array<{
    resolve: (token: string) => void
    reject: (err: unknown) => void
  }> = []
  private onUnauthorized?: () => void

  constructor() {
    this.client = axios.create({
      baseURL: APP_CONFIG.apiBaseUrl,
      timeout: 20000,
      headers: {
        'Content-Type': 'application/json',
      },
    })
    this.setupInterceptors()
  }

  setUnauthorizedHandler(handler: () => void) {
    this.onUnauthorized = handler
  }

  private setupInterceptors() {
    this.client.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
      const [token, deviceId] = await Promise.all([getAccessToken(), getDeviceId()])
      config.headers = config.headers ?? {}
      config.headers['X-Device-Id'] = deviceId
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
      return config
    })

    this.client.interceptors.response.use(
      (res) => res,
      async (error: AxiosError) => {
        const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
        const url = original?.url || ''
        const isAuthEndpoint =
          url.includes('/auth/token/') ||
          url.includes('/auth/register/') ||
          url.includes('/auth/token/refresh/') ||
          url.includes('/auth/change_password/') ||
          url.includes('/auth/delete_account/') ||
          url.includes('/auth/otp/')

        if (error.response?.status === 401 && original && !original._retry && !isAuthEndpoint) {
          original._retry = true
          if (this.isRefreshing) {
            return new Promise((resolve, reject) => {
              this.failedQueue.push({ resolve, reject })
            }).then((newToken) => {
              original.headers.Authorization = `Bearer ${newToken}`
              return this.client(original)
            })
          }

          this.isRefreshing = true
          try {
            const refresh = await getRefreshToken()
            if (!refresh) throw new Error('No refresh token')
            if (!this.refreshPromise) {
              this.refreshPromise = this.refreshAccessToken(refresh)
            }
            const tokens = await this.refreshPromise
            await saveTokens(tokens.access, tokens.refresh)
            this.failedQueue.forEach((q) => q.resolve(tokens.access))
            this.failedQueue = []
            original.headers.Authorization = `Bearer ${tokens.access}`
            return this.client(original)
          } catch (refreshErr) {
            this.failedQueue.forEach((q) => q.reject(refreshErr))
            this.failedQueue = []
            await clearTokens()
            this.onUnauthorized?.()
            return Promise.reject(refreshErr)
          } finally {
            this.isRefreshing = false
            this.refreshPromise = null
          }
        }
        return Promise.reject(error)
      }
    )
  }

  async refreshAccessToken(refresh: string): Promise<{ access: string; refresh?: string }> {
    const res = await axios.post(`${APP_CONFIG.apiBaseUrl}/auth/token/refresh/`, { refresh })
    return res.data?.data ?? res.data
  }

  extractError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
    const err = error as AxiosError<any>
    const data = err?.response?.data
    if (typeof data?.error?.message === 'string') return data.error.message
    if (typeof data?.detail === 'string') return data.detail
    if (typeof data?.message === 'string') return data.message
    if (data && typeof data === 'object') {
      const firstKey = Object.keys(data)[0]
      const val = data[firstKey]
      if (Array.isArray(val) && typeof val[0] === 'string') {
        return firstKey === 'non_field_errors' ? val[0] : `${firstKey}: ${val[0]}`
      }
    }
    if (err?.message === 'Network Error') return 'Unable to connect to server. Check your internet connection.'
    return fallback
  }

  // ── Auth ──────────────────────────────────────────────────────────────────
  async login(email: string, password: string): Promise<ApiEnvelope<{ access: string; refresh: string; user: User }>> {
    const res = await this.client.post('/auth/token/', { email: email.trim().toLowerCase(), password })
    const raw = res.data?.data ?? res.data
    if (raw?.access) {
      await saveTokens(raw.access, raw.refresh)
    }
    return { success: true, data: raw }
  }

  async register(payload: {
    first_name: string
    last_name: string
    email: string
    phone: string
    password: string
    password_confirm: string
    email_verification_token: string
  }): Promise<ApiEnvelope<any>> {
    const res = await this.client.post('/auth/register/', payload)
    const raw = res.data?.data ?? res.data
    if (raw?.access) {
      await saveTokens(raw.access, raw.refresh)
    }
    return { success: res.data?.success ?? true, data: raw, message: res.data?.message }
  }

  async sendOtp(email: string, purpose: 'login_otp' | 'signup_verify' | 'password_reset' | 'verify_email') {
    const res = await this.client.post('/auth/otp/send/', {
      email: email.trim().toLowerCase(),
      purpose,
    })
    return res.data as ApiEnvelope<any>
  }

  async verifyOtp(
    email: string,
    otp: string,
    purpose: 'login_otp' | 'signup_verify' | 'password_reset' | 'verify_email'
  ) {
    const res = await this.client.post('/auth/otp/verify/', {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
      purpose,
    })
    const raw = res.data?.data ?? res.data
    if (raw?.access) {
      await saveTokens(raw.access, raw.refresh)
    }
    return res.data as ApiEnvelope<any>
  }

  async socialFirebase(idToken: string) {
    const res = await this.client.post('/auth/social/firebase/', { id_token: idToken })
    const raw = res.data?.data ?? res.data
    if (raw?.access) {
      await saveTokens(raw.access, raw.refresh)
    }
    return { success: true, data: raw }
  }

  async resetPasswordWithToken(payload: {
    token: string
    new_password: string
    new_password_confirm: string
  }) {
    const res = await this.client.post('/auth/confirm_password_reset/', payload)
    return res.data as ApiEnvelope<any>
  }

  async logout(refresh?: string | null) {
    try {
      if (refresh) {
        await this.client.post('/auth/logout/', { refresh })
      } else {
        await this.releaseStreamSlot()
      }
    } catch {
      // Clear local session even if remote token expired
    } finally {
      await clearTokens()
    }
  }

  async getCurrentUser(): Promise<ApiEnvelope<User>> {
    const res = await this.client.get('/auth/users/me/')
    const user = res.data?.data ?? res.data
    return { success: true, data: user }
  }

  async updateProfile(data: Record<string, any>): Promise<ApiEnvelope<User>> {
    const res = await this.client.patch('/auth/users/update_me/', data)
    const user = res.data?.data ?? res.data
    return { success: true, data: user }
  }

  async changePassword(oldPassword: string, newPassword: string, newPasswordConfirm: string) {
    const res = await this.client.post('/auth/change_password/', {
      old_password: oldPassword,
      new_password: newPassword,
      new_password_confirm: newPasswordConfirm,
    })
    const raw = res.data?.data ?? res.data
    if (raw?.access) {
      await saveTokens(raw.access, raw.refresh)
    }
    return res.data as ApiEnvelope<any>
  }

  async deleteAccount(password: string) {
    const res = await this.client.post('/auth/delete_account/', { password })
    return res.data as ApiEnvelope<any>
  }

  async getDeletionRequest() {
    const res = await this.client.get('/auth/deletion-request/')
    return res.data as ApiEnvelope<any>
  }

  async submitDeletionRequest(payload: {
    reason: string
    experience_rating: string
    would_return: string
    additional_feedback?: string
  }) {
    const res = await this.client.post('/auth/deletion-request/', payload)
    return res.data as ApiEnvelope<any>
  }

  // ── Courses & Enrollment ──────────────────────────────────────────────────
  async getCourses(params?: { search?: string; language?: string; level?: string; page?: number; page_size?: number }) {
    const res = await this.client.get('/courses/courses/', { params })
    return res.data
  }

  async getCourse(slug: string) {
    const res = await this.client.get(`/courses/courses/${encodeURIComponent(slug)}/`)
    return res.data
  }

  async getCourseCurriculum(slug: string) {
    const res = await this.client.get(`/courses/courses/${encodeURIComponent(slug)}/curriculum/`)
    return res.data
  }

  async enrollInCourse(slug: string) {
    const res = await this.client.post(`/courses/courses/${encodeURIComponent(slug)}/enroll/`)
    return res.data
  }

  async getMyEnrollments() {
    const res = await this.client.get('/courses/enrollments/')
    return res.data
  }

  // ── Video Streaming & Progress ────────────────────────────────────────────
  async getStreamUrl(lessonId: number) {
    const res = await this.client.post('/media/stream/get_stream_url/', { lesson_id: lessonId })
    return res.data
  }

  async releaseStreamSlot() {
    try {
      await this.client.post('/media/stream/release/')
    } catch {
      // Non-fatal
    }
  }

  async sendPlaybackHeartbeat(payload: {
    lesson_id: number
    position_seconds: number
    duration_seconds?: number
    watch_time_delta?: number
  }) {
    const res = await this.client.post('/media/playback/heartbeat/', payload)
    return res.data
  }

  async markLessonComplete(lessonId: number) {
    const res = await this.client.post('/media/playback/complete/', { lesson_id: lessonId })
    return res.data
  }

  async getAllProgress() {
    const res = await this.client.get('/courses/progress/')
    return res.data
  }

  async getContinueWatching() {
    const res = await this.client.get('/courses/progress/continue_watching/')
    return res.data
  }

  // ── Quizzes ───────────────────────────────────────────────────────────────
  async getQuiz(quizId: number) {
    const res = await this.client.get(`/courses/quizzes/${quizId}/`)
    return res.data
  }

  async submitQuiz(quizId: number, answers: Record<string, any>) {
    const res = await this.client.post(`/courses/quizzes/${quizId}/submit/`, { answers })
    return res.data
  }

  async getQuizAttempts() {
    const res = await this.client.get('/courses/quizzes/my_attempts/')
    return res.data
  }

  // ── Certificates ──────────────────────────────────────────────────────────
  async getCertificates() {
    const res = await this.client.get('/courses/certificates/')
    return res.data
  }

  async verifyCertificate(certificateId: string) {
    const res = await this.client.get('/courses/certificates/verify/', {
      params: { certificate_id: certificateId.trim() },
    })
    return res.data
  }

  getCertificateDownloadUrl(certificateId: string): string {
    return `${APP_CONFIG.apiBaseUrl}/courses/certificates/${encodeURIComponent(certificateId)}/download/`
  }

  // ── Subscriptions ─────────────────────────────────────────────────────────
  async getPlans() {
    const res = await this.client.get('/subscriptions/plans/')
    return res.data
  }

  async getCurrentSubscription() {
    const res = await this.client.get('/subscriptions/current/')
    return res.data
  }

  async cancelSubscription() {
    const res = await this.client.post('/subscriptions/cancel/')
    return res.data
  }

  async reactivateSubscription() {
    const res = await this.client.post('/subscriptions/reactivate/')
    return res.data
  }
}

export const api = new MobileApiClient()

export function normalizeList<T = any>(payload: any): T[] {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.results)) return payload.results
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.data?.results)) return payload.data.results
  return []
}
