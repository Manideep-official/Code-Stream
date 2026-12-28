import { describe, it, expect, vi, beforeEach } from 'vitest'
import { useAuthStore, useUIStore, usePlayerStore, useCoursePlayerStore } from '../store'

// Mock localStorage/sessionStorage
const mockStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
}

Object.defineProperty(global, 'localStorage', { value: mockStorage })
Object.defineProperty(global, 'sessionStorage', { value: mockStorage })

describe('Auth Store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: true,
    })
  })

  it('initializes with correct default state', () => {
    const state = useAuthStore.getState()
    expect(state.user).toBeNull()
    expect(state.accessToken).toBeNull()
    expect(state.isAuthenticated).toBe(false)
    expect(state.isLoading).toBe(true)
  })

  it('sets user and authentication state on login', () => {
    const mockUser = { id: 1, email: 'test@example.com', first_name: 'Test' }
    const mockToken = 'mock-access-token'

    useAuthStore.getState().login(mockUser, mockToken)

    const state = useAuthStore.getState()
    expect(state.user).toEqual(mockUser)
    expect(state.accessToken).toBe(mockToken)
    expect(state.isAuthenticated).toBe(true)
  })

  it('updates user data', () => {
    const mockUser = { id: 1, email: 'test@example.com', first_name: 'Test' }
    useAuthStore.setState({ user: mockUser, isAuthenticated: true })

    useAuthStore.getState().updateUser({ first_name: 'Updated' })

    const state = useAuthStore.getState()
    expect(state.user?.first_name).toBe('Updated')
  })

  it('updates preferences', () => {
    const mockUser = { 
      id: 1, 
      email: 'test@example.com', 
      first_name: 'Test',
      preferences: { theme: 'light' }
    }
    useAuthStore.setState({ user: mockUser, isAuthenticated: true })

    useAuthStore.getState().updatePreferences({ theme: 'dark' })

    const state = useAuthStore.getState()
    expect(state.user?.preferences?.theme).toBe('dark')
  })

  it('clears state on logout', async () => {
    const mockUser = { id: 1, email: 'test@example.com', first_name: 'Test' }
    useAuthStore.setState({ user: mockUser, isAuthenticated: true, accessToken: 'token' })

    await useAuthStore.getState().logout()

    const state = useAuthStore.getState()
    expect(state.user).toBeNull()
    expect(state.accessToken).toBeNull()
    expect(state.isAuthenticated).toBe(false)
  })

  it('keeps isLoading true during hydrate when no in-memory token exists yet', async () => {
    await useAuthStore.getState().logout()
    useAuthStore.setState({ isLoading: false, isAuthenticated: false })

    useAuthStore.getState().hydrate()

    const state = useAuthStore.getState()
    expect(state.accessToken).toBeNull()
    expect(state.isLoading).toBe(true)
  })

  it('marks authenticated and done loading during hydrate when in-memory token exists', () => {
    const mockUser = { id: 1, email: 'test@example.com', first_name: 'Test' }
    useAuthStore.getState().login(mockUser, 'live-access-token')
    useAuthStore.setState({ isLoading: true, isAuthenticated: false })

    useAuthStore.getState().hydrate()

    const state = useAuthStore.getState()
    expect(state.accessToken).toBe('live-access-token')
    expect(state.isAuthenticated).toBe(true)
    expect(state.isLoading).toBe(false)
  })
})

describe('UI Store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useUIStore.setState({
      theme: 'light',
      sidebarOpen: false,
      sidebarCollapsed: false,
      toasts: [],
      modals: {},
    })
  })

  it('toggles sidebar', () => {
    expect(useUIStore.getState().sidebarOpen).toBe(false)
    
    useUIStore.getState().toggleSidebar()
    expect(useUIStore.getState().sidebarOpen).toBe(true)
    
    useUIStore.getState().toggleSidebar()
    expect(useUIStore.getState().sidebarOpen).toBe(false)
  })

  it('sets sidebar collapsed state', () => {
    useUIStore.getState().setSidebarCollapsed(true)
    expect(useUIStore.getState().sidebarCollapsed).toBe(true)
  })

  it('adds and removes toasts', () => {
    const toastId = useUIStore.getState().addToast({ type: 'success', message: 'Test' })
    expect(useUIStore.getState().toasts).toHaveLength(1)
    expect(useUIStore.getState().toasts[0].message).toBe('Test')

    useUIStore.getState().removeToast(toastId)
    expect(useUIStore.getState().toasts).toHaveLength(0)
  })

  it('opens and closes modals', () => {
    useUIStore.getState().openModal('test', { data: 'test' })
    expect(useUIStore.getState().modals.test?.isOpen).toBe(true)

    useUIStore.getState().closeModal('test')
    expect(useUIStore.getState().modals.test?.isOpen).toBe(false)
  })

  it('keeps theme fixed to light mode', () => {
    expect(useUIStore.getState().theme).toBe('light')
  })
})

describe('Player Store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    usePlayerStore.setState({
      currentLessonId: null,
      isPlaying: false,
      currentTime: 0,
      duration: 0,
      volume: 1,
      playbackRate: 1,
      quality: 'auto',
      isFullscreen: false,
      isPiP: false,
    })
  })

  it('sets current lesson', () => {
    usePlayerStore.getState().setCurrentLesson(123)
    expect(usePlayerStore.getState().currentLessonId).toBe(123)
  })

  it('controls playback', () => {
    usePlayerStore.getState().setPlaying(true)
    expect(usePlayerStore.getState().isPlaying).toBe(true)

    usePlayerStore.getState().setPlaying(false)
    expect(usePlayerStore.getState().isPlaying).toBe(false)
  })

  it('sets current time and duration', () => {
    usePlayerStore.getState().setCurrentTime(120)
    expect(usePlayerStore.getState().currentTime).toBe(120)

    usePlayerStore.getState().setDuration(3600)
    expect(usePlayerStore.getState().duration).toBe(3600)
  })

  it('sets volume within bounds', () => {
    usePlayerStore.getState().setVolume(1.5)
    expect(usePlayerStore.getState().volume).toBe(1)

    usePlayerStore.getState().setVolume(-0.5)
    expect(usePlayerStore.getState().volume).toBe(0)

    usePlayerStore.getState().setVolume(0.7)
    expect(usePlayerStore.getState().volume).toBe(0.7)
  })

  it('sets playback rate', () => {
    usePlayerStore.getState().setPlaybackRate(1.5)
    expect(usePlayerStore.getState().playbackRate).toBe(1.5)
  })

  it('sets quality', () => {
    usePlayerStore.getState().setQuality('720p')
    expect(usePlayerStore.getState().quality).toBe('720p')
  })

  it('controls fullscreen', () => {
    usePlayerStore.getState().setFullscreen(true)
    expect(usePlayerStore.getState().isFullscreen).toBe(true)
  })

  it('controls PiP', () => {
    usePlayerStore.getState().setPiP(true)
    expect(usePlayerStore.getState().isPiP).toBe(true)
  })

  it('resets all state', () => {
    usePlayerStore.getState().setCurrentLesson(123)
    usePlayerStore.getState().setPlaying(true)
    usePlayerStore.getState().setCurrentTime(120)
    usePlayerStore.getState().setVolume(0.5)

    usePlayerStore.getState().reset()

    const state = usePlayerStore.getState()
    expect(state.currentLessonId).toBeNull()
    expect(state.isPlaying).toBe(false)
    expect(state.currentTime).toBe(0)
    expect(state.volume).toBe(1)
  })
})

describe('Course Player Store', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useCoursePlayerStore.setState({
      currentCourseSlug: null,
      currentLessonId: null,
      expandedModules: new Set(),
      completedLessons: new Set(),
    })
  })

  it('sets current course and resets progress', () => {
    useCoursePlayerStore.getState().setCurrentCourse('python-fundamentals')
    expect(useCoursePlayerStore.getState().currentCourseSlug).toBe('python-fundamentals')
    expect(useCoursePlayerStore.getState().expandedModules.size).toBe(0)
    expect(useCoursePlayerStore.getState().completedLessons.size).toBe(0)
  })

  it('sets current lesson', () => {
    useCoursePlayerStore.getState().setCurrentLesson(456)
    expect(useCoursePlayerStore.getState().currentLessonId).toBe(456)
  })

  it('toggles module expansion', () => {
    useCoursePlayerStore.getState().toggleModule(1)
    expect(useCoursePlayerStore.getState().expandedModules.has(1)).toBe(true)

    useCoursePlayerStore.getState().toggleModule(1)
    expect(useCoursePlayerStore.getState().expandedModules.has(1)).toBe(false)
  })

  it('marks lesson as complete', () => {
    useCoursePlayerStore.getState().markLessonComplete(789)
    expect(useCoursePlayerStore.getState().completedLessons.has(789)).toBe(true)
  })

  it('resets all state', () => {
    useCoursePlayerStore.getState().setCurrentCourse('test-course')
    useCoursePlayerStore.getState().setCurrentLesson(123)
    useCoursePlayerStore.getState().toggleModule(1)
    useCoursePlayerStore.getState().markLessonComplete(456)

    useCoursePlayerStore.getState().reset()

    const state = useCoursePlayerStore.getState()
    expect(state.currentCourseSlug).toBeNull()
    expect(state.currentLessonId).toBeNull()
    expect(state.expandedModules.size).toBe(0)
    expect(state.completedLessons.size).toBe(0)
  })
})