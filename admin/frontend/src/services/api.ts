import type { AnalyticsOverview, DeletionRequestItem, DeletionRequestsPayload, MemberFilterStatus, MembersPage } from '../types'

const ORIGIN = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/$/, '')
const BASE = `${ORIGIN}/api/v1/private-analytics`

interface ApiResult<T> {
  ok: boolean
  status: number
  data?: T
  message?: string
  cooldownSeconds?: number
}

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  const body = await res.json().catch(() => ({}))
  return {
    ok: res.ok,
    status: res.status,
    data: body?.data as T | undefined,
    message: body?.error?.message || body?.message,
    cooldownSeconds: body?.data?.cooldown_seconds,
  }
}

export const adminApi = {
  checkStatus: () => request<{ email: string; created_at: string }>('/auth/status/'),

  requestOtp: (email: string) =>
    request<{ expires_in: number; cooldown_seconds: number }>('/auth/request-otp/', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    }),

  verifyOtp: (email: string, otp: string) =>
    request<{ session_token: string; email: string; expires_in: number }>('/auth/verify-otp/', {
      method: 'POST',
      body: JSON.stringify({ email: email.trim().toLowerCase(), otp: otp.trim() }),
    }),

  logout: () => request('/auth/logout/', { method: 'POST' }),

  getOverview: () => request<AnalyticsOverview>('/overview/'),

  getMembers: (params: { status: MemberFilterStatus; search: string; page: number; pageSize?: number }) => {
    const qs = new URLSearchParams({
      status: params.status,
      search: params.search,
      page: String(params.page),
      page_size: String(params.pageSize ?? 20),
    })
    return request<MembersPage>(`/members/?${qs.toString()}`)
  },

  getDeletionRequests: () => request<DeletionRequestsPayload>('/deletion-requests/'),

  approveDeletionRequest: (requestId: number, adminNotes: string) =>
    request<DeletionRequestItem>(`/deletion-requests/${requestId}/approve/`, {
      method: 'POST',
      body: JSON.stringify({ admin_notes: adminNotes }),
    }),

  rejectDeletionRequest: (requestId: number, adminNotes: string) =>
    request<DeletionRequestItem>(`/deletion-requests/${requestId}/reject/`, {
      method: 'POST',
      body: JSON.stringify({ admin_notes: adminNotes }),
    }),

  async downloadExcel(status: MemberFilterStatus, search: string): Promise<{ ok: boolean; unauthorized?: boolean }> {
    const qs = new URLSearchParams({ status, search })
    const res = await fetch(`${BASE}/export/excel/?${qs.toString()}`, { credentials: 'include' })
    if (res.status === 401 || res.status === 403) {
      return { ok: false, unauthorized: true }
    }
    if (!res.ok) {
      return { ok: false }
    }
    const disposition = res.headers.get('Content-Disposition') || ''
    const match = disposition.match(/filename="?([^"]+)"?/i)
    const filename = match?.[1] || `madhutechskills-analytics-${status}.xlsx`

    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    return { ok: true }
  },
}

export function formatINR(value: number | undefined): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(value ?? 0)
  } catch {
    return `₹${Number(value ?? 0).toFixed(2)}`
  }
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
