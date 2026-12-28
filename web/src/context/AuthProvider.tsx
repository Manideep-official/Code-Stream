'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../store'
import { api } from '../services/api'
import { getAccessToken, getRefreshToken, saveTokens, clearTokens } from '../utils/authStorage'

interface AuthContextType {
  isInitialized: boolean
  initializeAuth: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// Module-level single-flight guard prevents React StrictMode double-mounts from
// rotating and blacklisting the same refresh token concurrently.
let initPromise: Promise<void> | null = null

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setUser, setAccessToken, setLoading, logout } = useAuthStore()
  const queryClient = useQueryClient()
  const [isInitialized, setIsInitialized] = useState(false)

  const initializeAuth = async () => {
    if (initPromise) return initPromise

    initPromise = (async () => {
      try {
        // Hydrate cached user immediately so UI doesn't flash logged-out
        const storedUser = sessionStorage.getItem('codestream-auth')
        let hasStoredUser = false
        if (storedUser) {
          try {
            const parsed = JSON.parse(storedUser)
            if (parsed.state?.user) {
              setUser(parsed.state.user)
              hasStoredUser = true
            }
          } catch {}
        }

        let accessToken = await getAccessToken()
        const refreshToken = await getRefreshToken()

        // Proactively exchange refresh token for a fresh in-memory access token
        // BEFORE calling /me/ so StrictMode or parallel queries never race on rotation.
        if (!accessToken && refreshToken) {
          try {
            const refreshed = await api.refreshAccessToken(refreshToken)
            if (refreshed?.access) {
              await saveTokens(refreshed.access, refreshed.refresh || refreshToken)
              accessToken = refreshed.access
              setAccessToken(refreshed.access)
            }
          } catch (refreshErr: unknown) {
            const status = (refreshErr as { response?: { status?: number } })?.response?.status
            if (status === 401 || status === 403) {
              await clearTokens()
              queryClient.clear()
              await logout()
              return
            }
            // Transient network error: keep stored session state intact
          }
        }

        if (accessToken) {
          const response = await api.getCurrentUser()
          const latestAccess = await getAccessToken()
          if (latestAccess) {
            setAccessToken(latestAccess)
          }
          if (response?.data) {
            setUser(response.data)
          } else if (response?.id) {
            setUser(response)
          }
        } else if (hasStoredUser && !refreshToken) {
          // Cached profile without any usable refresh token
          queryClient.clear()
          await logout()
        }
      } catch (err: unknown) {
        const status = (err as { response?: { status?: number } })?.response?.status
        if (status === 401 || status === 403) {
          queryClient.clear()
          await logout()
        }
      } finally {
        setLoading(false)
        setIsInitialized(true)
      }
    })()

    try {
      await initPromise
    } finally {
      initPromise = null
    }
  }

  useEffect(() => {
    initializeAuth()
  }, [])

  // Listen for cross-tab logout via localStorage refresh token key
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'codestream_refresh_token' && !e.newValue) {
        setUser(null)
        setAccessToken(null)
        useAuthStore.getState().logout()
        const path = typeof window !== 'undefined' ? window.location.pathname : ''
        const isProtectedPath =
          path.startsWith('/dashboard') ||
          path.startsWith('/settings') ||
          (path.startsWith('/courses/') && path.endsWith('/learn'))
        if (isProtectedPath) {
          window.location.href = '/login'
        }
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [setUser, setAccessToken])

  return (
    <AuthContext.Provider value={{ isInitialized, initializeAuth }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
