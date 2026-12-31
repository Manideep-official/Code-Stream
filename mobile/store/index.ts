import { create } from 'zustand'
import * as Haptics from 'expo-haptics'
import type { User } from '../types'
import {
  clearTokens,
  getAccessToken,
  getCachedUser,
  getRefreshToken,
  getSavedTheme,
  saveTheme,
  saveTokens,
  setCachedUser,
} from '../services/storage'
import { api } from '../services/api'

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  hasActiveSubscription: boolean
  isLoading: boolean
  hydrate: () => Promise<void>
  loginWithTokens: (user: User, access: string, refresh?: string) => Promise<void>
  setUser: (user: User | null) => Promise<void>
  logout: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  hasActiveSubscription: false,
  isLoading: true,

  hydrate: async () => {
    try {
      const [cached, access, refresh] = await Promise.all([
        getCachedUser(),
        getAccessToken(),
        getRefreshToken(),
      ])

      if (cached) {
        try {
          const parsed = JSON.parse(cached) as User
          set({
            user: parsed,
            isAuthenticated: true,
            hasActiveSubscription: !!parsed.has_active_subscription,
          })
        } catch {
          await setCachedUser(null)
        }
      }

      if (access || refresh) {
        if (!access && refresh) {
          const tokens = await api.refreshAccessToken(refresh)
          await saveTokens(tokens.access, tokens.refresh)
        }
        const me = await api.getCurrentUser()
        if (me.data) {
          await setCachedUser(JSON.stringify(me.data))
          set({
            user: me.data,
            isAuthenticated: true,
            hasActiveSubscription: !!me.data.has_active_subscription,
            isLoading: false,
          })
          return
        }
      }

      if (cached && !access && !refresh) {
        await setCachedUser(null)
        set({ user: null, isAuthenticated: false, hasActiveSubscription: false })
      }
    } catch {
      await clearTokens()
      await setCachedUser(null)
      set({ user: null, isAuthenticated: false, hasActiveSubscription: false })
    } finally {
      set({ isLoading: false })
    }
  },

  loginWithTokens: async (user, access, refresh) => {
    await saveTokens(access, refresh)
    await setCachedUser(JSON.stringify(user))
    set({
      user,
      isAuthenticated: true,
      hasActiveSubscription: !!user.has_active_subscription,
      isLoading: false,
    })
  },

  setUser: async (user) => {
    await setCachedUser(user ? JSON.stringify(user) : null)
    set({
      user,
      isAuthenticated: !!user,
      hasActiveSubscription: !!user?.has_active_subscription,
    })
  },

  logout: async () => {
    const refresh = await getRefreshToken()
    await api.logout(refresh)
    await setCachedUser(null)
    set({
      user: null,
      isAuthenticated: false,
      hasActiveSubscription: false,
    })
  },
}))

export type ToastKind = 'success' | 'error' | 'info'

export interface ToastMessage {
  id: string
  kind: ToastKind
  text: string
}

interface UIState {
  themeMode: 'light' | 'dark' | 'system'
  toast: ToastMessage | null
  hydrateTheme: () => Promise<void>
  setThemeMode: (mode: 'light' | 'dark' | 'system') => Promise<void>
  showToast: (text: string, kind?: ToastKind) => void
  clearToast: () => void
}

let toastTimer: ReturnType<typeof setTimeout> | null = null

export const useUIStore = create<UIState>((set) => ({
  themeMode: 'light',
  toast: null,

  hydrateTheme: async () => {
    const mode = await getSavedTheme()
    set({ themeMode: mode })
  },

  setThemeMode: async (mode) => {
    await saveTheme(mode)
    set({ themeMode: mode })
    try {
      await Haptics.selectionAsync()
    } catch {}
  },

  showToast: (text, kind = 'info') => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: { id: String(Date.now()), kind, text } })
    if (kind === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    } else if (kind === 'error') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {})
    }
    toastTimer = setTimeout(() => {
      set({ toast: null })
    }, 3200)
  },

  clearToast: () => {
    if (toastTimer) clearTimeout(toastTimer)
    set({ toast: null })
  },
}))

export function triggerHaptic(type: 'light' | 'selection' = 'light') {
  if (type === 'selection') {
    Haptics.selectionAsync().catch(() => {})
  } else {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
  }
}
