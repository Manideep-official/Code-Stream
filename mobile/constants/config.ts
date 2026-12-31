export const APP_CONFIG = {
  name: 'MadhuTechSkills',
  tagline: 'Engineering Education Platform',
  bundleId: 'com.madhutechskills.app',
  scheme: 'madhutechskills',
  supportEmail: 'support@madhutechskills.com',
  apiBaseUrl: (process.env.EXPO_PUBLIC_API_URL || 'https://api.madhutechskills.com/api/v1').replace(/\/$/, ''),
  webUrl: (process.env.EXPO_PUBLIC_WEB_URL || 'https://course.madhutechskills.com').replace(/\/$/, ''),
  firebase: {
    apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
    authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'mts-courses.firebaseapp.com',
    projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'mts-courses',
    appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
  },
  googleOAuth: {
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '',
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '',
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '',
  },
  storageKeys: {
    accessToken: 'mts_access_token',
    refreshToken: 'mts_refresh_token',
    deviceId: 'mts_device_id',
    authUser: 'mts_auth_user',
    theme: 'mts_theme_mode',
  },
} as const

export const API_ORIGIN = APP_CONFIG.apiBaseUrl.replace(/\/api\/v1$/, '')

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null
  if (url.startsWith('http://') || url.startsWith('https://')) return url
  if (url.startsWith('/')) return `${API_ORIGIN}${url}`
  return `${API_ORIGIN}/${url}`
}

export const isMobileGoogleAuthReady = (): boolean =>
  Boolean(
    APP_CONFIG.firebase.apiKey &&
      APP_CONFIG.firebase.projectId &&
      (APP_CONFIG.googleOAuth.iosClientId ||
        APP_CONFIG.googleOAuth.androidClientId ||
        APP_CONFIG.googleOAuth.webClientId)
  )
