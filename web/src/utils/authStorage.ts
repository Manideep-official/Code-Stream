// Auth storage for tokens
// Access token stored in memory (via Zustand store)
// Refresh token stored in localStorage for session restoration

export interface TokenPair {
  access: string
  refresh: string
}

const REFRESH_TOKEN_KEY = 'codestream_refresh_token'

let memoryAccessToken: string | null = null

export function getMemoryAccessToken(): string | null {
  return memoryAccessToken
}

export function setMemoryAccessToken(token: string | null): void {
  memoryAccessToken = token
}

export async function getAccessToken(): Promise<string | null> {
  return memoryAccessToken
}

export async function getRefreshToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

export async function saveTokens(accessToken: string, refreshToken?: string): Promise<void> {
  memoryAccessToken = accessToken
  if (refreshToken && typeof window !== 'undefined') {
    try {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
    } catch {}
  }
}

export async function clearTokens(): Promise<void> {
  memoryAccessToken = null
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(REFRESH_TOKEN_KEY)
    } catch {}
  }
}

// Check if user is authenticated (has access token in memory)
export function isAuthenticated(): boolean {
  return !!memoryAccessToken
}

// Token expiry utilities
export function getTokenExpiry(token: string): Date | null {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]))
    return new Date(payload.exp * 1000)
  } catch {
    return null
  }
}

export function isTokenExpired(token: string): boolean {
  const expiry = getTokenExpiry(token)
  if (!expiry) return true
  return expiry < new Date()
}

export function getTokenTimeRemaining(token: string): number {
  const expiry = getTokenExpiry(token)
  if (!expiry) return 0
  return Math.max(0, expiry.getTime() - Date.now())
}
