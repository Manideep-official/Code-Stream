'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useAuthStore } from '../store'
import { api } from '../services/api'
import { getAccessToken, getRefreshToken } from '../utils/authStorage'

interface AuthContextType {
  isInitialized: boolean
  initializeAuth: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { user, isAuthenticated, isLoading, setUser, setAccessToken, setLoading, logout } = useAuthStore()
  const [isInitialized, setIsInitialized] = useState(false)

  const initializeAuth = async () => {
    if (isInitialized) return

    try {
      // Check if we have a stored user (from sessionStorage)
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

      const refreshToken = await getRefreshToken()
      const accessToken = await getAccessToken()

      // Only attempt to fetch current user profile if session tokens or user exist
      if (accessToken || refreshToken || hasStoredUser) {
        const response = await api.getCurrentUser()
        if (response?.data) {
          setUser(response.data)
        } else if (response?.id) {
          setUser(response)
        }
      }
    } catch (error) {
      // Stale or expired token, clear auth state safely without hard reloading
      await logout()
    } finally {
      setLoading(false)
      setIsInitialized(true)
    }
  }

  useEffect(() => {
    initializeAuth()
  }, [])

  // Listen for auth changes from other tabs
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'codestream-auth') {
        if (e.newValue) {
          try {
            const parsed = JSON.parse(e.newValue)
            if (parsed.state?.user) {
              setUser(parsed.state.user)
            }
          } catch {}
        } else {
          // Logged out in another tab
          setUser(null)
          setAccessToken(null)
          useAuthStore.getState().logout()
          if (
            typeof window !== 'undefined' &&
            !window.location.pathname.startsWith('/login') &&
            !window.location.pathname.startsWith('/register')
          ) {
            window.location.href = '/login'
          }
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
