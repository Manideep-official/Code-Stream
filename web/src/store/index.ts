import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { User, UserPreferences } from '../types'
import { setMemoryAccessToken, getMemoryAccessToken, clearTokens } from '../utils/authStorage'

// Auth Store
interface AuthState {
  user: User | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  hasActiveSubscription: boolean
  setUser: (user: User | null) => void
  setAccessToken: (token: string | null) => void
  login: (user: User, accessToken: string) => void
  logout: () => Promise<void>
  updateUser: (data: Partial<User>) => void
  updatePreferences: (preferences: Partial<UserPreferences>) => void
  setLoading: (loading: boolean) => void
  hydrate: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: true,
      hasActiveSubscription: false,

      setUser: (user) => set({ user, isAuthenticated: !!user, hasActiveSubscription: !!user?.has_active_subscription }),

      setAccessToken: (token) => {
        setMemoryAccessToken(token)
        set({ accessToken: token })
      },

      login: (user, accessToken) => {
        setMemoryAccessToken(accessToken)
        set({ user, accessToken, isAuthenticated: true, hasActiveSubscription: !!user?.has_active_subscription })
      },

      logout: async () => {
        await clearTokens()
        set({ user: null, accessToken: null, isAuthenticated: false, hasActiveSubscription: false })
      },

      updateUser: (data) =>
        set((state) => {
          const user = state.user ? { ...state.user, ...data } : null
          return {
            user,
            hasActiveSubscription: !!user?.has_active_subscription,
          }
        }),

      updatePreferences: (preferences) =>
        set((state) => ({
          user: state.user
            ? { ...state.user, preferences: { ...state.user.preferences, ...preferences } }
            : null,
        })),

      setLoading: (isLoading) => set({ isLoading }),

      hydrate: () => {
        const token = getMemoryAccessToken()
        // Keep isLoading true when no in-memory access token exists yet so
        // ProtectedRoute waits for AuthProvider to refresh the session from
        // localStorage instead of prematurely redirecting to /login on reload.
        if (token) {
          set({ accessToken: token, isAuthenticated: true, isLoading: false })
        } else {
          set({ accessToken: null, isLoading: true })
        }
      },
    }),
    {
      name: 'codestream-auth',
      storage: createJSONStorage(() => sessionStorage), // Use sessionStorage for auth
      partialize: (state) => ({
        user: state.user,
        // Don't persist accessToken - it's in memory
      }),
      onRehydrateStorage: () => (state) => {
        state?.hydrate()
      },
    }
  )
)

// UI Store (Light-only theme enforced across the platform)
interface UIState {
  theme: 'light'
  sidebarOpen: boolean
  sidebarCollapsed: boolean
  toasts: Toast[]
  modals: Record<string, ModalState>
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  setSidebarCollapsed: (collapsed: boolean) => void
  addToast: (toast: Omit<Toast, 'id'>) => string
  removeToast: (id: string) => void
  openModal: (key: string, data?: unknown) => void
  closeModal: (key: string) => void
}

export interface Toast {
  id: string
  type: 'success' | 'error' | 'warning' | 'info' | 'loading'
  message: string
  duration?: number
}

export interface ModalState {
  isOpen: boolean
  data?: unknown
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      theme: 'light',
      sidebarOpen: false,
      sidebarCollapsed: false,
      toasts: [],
      modals: {},

      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

      addToast: (toast) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
        const newToast = { ...toast, id }
        set((state) => ({ toasts: [...state.toasts, newToast] }))
        return id
      },

      removeToast: (id) =>
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

      openModal: (key, data) =>
        set((state) => ({
          modals: { ...state.modals, [key]: { isOpen: true, data } },
        })),

      closeModal: (key) =>
        set((state) => ({
          modals: { ...state.modals, [key]: { isOpen: false, data: undefined } },
        })),
    }),
    {
      name: 'codestream-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    }
  )
)

// Video Player Store
interface PlayerState {
  currentLessonId: number | null
  isPlaying: boolean
  currentTime: number
  duration: number
  volume: number
  playbackRate: number
  quality: string
  isFullscreen: boolean
  isPiP: boolean
  setCurrentLesson: (lessonId: number | null) => void
  setPlaying: (playing: boolean) => void
  setCurrentTime: (time: number) => void
  setDuration: (duration: number) => void
  setVolume: (volume: number) => void
  setPlaybackRate: (rate: number) => void
  setQuality: (quality: string) => void
  setFullscreen: (fullscreen: boolean) => void
  setPiP: (pip: boolean) => void
  reset: () => void
}

export const usePlayerStore = create<PlayerState>((set) => ({
  currentLessonId: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 1,
  playbackRate: 1,
  quality: 'auto',
  isFullscreen: false,
  isPiP: false,

  setCurrentLesson: (lessonId) => set({ currentLessonId: lessonId }),

  setPlaying: (isPlaying) => set({ isPlaying }),

  setCurrentTime: (currentTime) => set({ currentTime }),

  setDuration: (duration) => set({ duration }),

  setVolume: (volume) => set({ volume: Math.max(0, Math.min(1, volume)) }),

  setPlaybackRate: (playbackRate) => set({ playbackRate }),

  setQuality: (quality) => set({ quality }),

  setFullscreen: (isFullscreen) => set({ isFullscreen }),

  setPiP: (isPiP) => set({ isPiP }),

  reset: () =>
    set({
      currentLessonId: null,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      playbackRate: 1,
      quality: 'auto',
      isFullscreen: false,
      isPiP: false,
    }),
}))

// Course Player Store (for curriculum sidebar state)
interface CoursePlayerState {
  currentCourseSlug: string | null
  currentLessonId: number | null
  expandedModules: Set<number>
  completedLessons: Set<number>
  setCurrentCourse: (slug: string | null) => void
  setCurrentLesson: (lessonId: number | null) => void
  toggleModule: (moduleId: number) => void
  markLessonComplete: (lessonId: number) => void
  reset: () => void
}

export const useCoursePlayerStore = create<CoursePlayerState>((set) => ({
  currentCourseSlug: null,
  currentLessonId: null,
  expandedModules: new Set(),
  completedLessons: new Set(),

  setCurrentCourse: (slug) => set({ currentCourseSlug: slug, expandedModules: new Set(), completedLessons: new Set() }),

  setCurrentLesson: (lessonId) => set({ currentLessonId: lessonId }),

  toggleModule: (moduleId) =>
    set((state) => {
      const newExpanded = new Set(state.expandedModules)
      if (newExpanded.has(moduleId)) {
        newExpanded.delete(moduleId)
      } else {
        newExpanded.add(moduleId)
      }
      return { expandedModules: newExpanded }
    }),

  markLessonComplete: (lessonId) =>
    set((state) => {
      const newCompleted = new Set(state.completedLessons)
      newCompleted.add(lessonId)
      return { completedLessons: newCompleted }
    }),

  reset: () =>
    set({
      currentCourseSlug: null,
      currentLessonId: null,
      expandedModules: new Set(),
      completedLessons: new Set(),
    }),
}))