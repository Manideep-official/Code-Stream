export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000/api/v1'
export const STRIPE_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY || ''
export const FRONTEND_URL = process.env.EXPO_PUBLIC_FRONTEND_URL || 'http://localhost:3000'

export const APP_CONFIG = {
  name: 'CodeStream',
  version: '1.0.0',
  bundleIdentifier: 'com.codestream.mobile',
}

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'cs_access_token',
  REFRESH_TOKEN: 'cs_refresh_token',
  USER_PREFERENCES: 'cs_user_preferences',
  THEME: 'cs_theme',
  ONBOARDING_COMPLETE: 'cs_onboarding_complete',
}

export const VIDEO_QUALITIES = [
  { label: 'Auto', value: 'auto', bitrate: 0 },
  { label: '1080p', value: '1080p', bitrate: 5000000 },
  { label: '720p', value: '720p', bitrate: 2500000 },
  { label: '480p', value: '480p', bitrate: 1000000 },
  { label: '360p', value: '360p', bitrate: 600000 },
]

export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2]

export const HEARTBEAT_INTERVAL = 10000 // 10 seconds
export const AUTO_COMPLETE_THRESHOLD = 0.9 // 90%

export const LANGUAGES = [
  'Python', 'JavaScript', 'TypeScript', 'Java', 'C', 'C++', 'Go', 'Rust',
  'Full Stack', 'DevOps', 'DSA', 'Systems', 'React', 'Node.js', 'Django'
]

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced']

export const THEMES = ['light', 'dark', 'system'] as const