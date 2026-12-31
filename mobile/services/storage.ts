import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { APP_CONFIG } from '../constants/config'

const memoryFallback = new Map<string, string>()

async function getItem(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : memoryFallback.get(key) ?? null
    }
    return await SecureStore.getItemAsync(key)
  } catch {
    return memoryFallback.get(key) ?? null
  }
}

async function setItem(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
      else memoryFallback.set(key, value)
      return
    }
    await SecureStore.setItemAsync(key, value)
  } catch {
    memoryFallback.set(key, value)
  }
}

async function removeItem(key: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key)
      else memoryFallback.delete(key)
      return
    }
    await SecureStore.deleteItemAsync(key)
  } catch {
    memoryFallback.delete(key)
  }
}

export async function getAccessToken(): Promise<string | null> {
  return getItem(APP_CONFIG.storageKeys.accessToken)
}

export async function getRefreshToken(): Promise<string | null> {
  return getItem(APP_CONFIG.storageKeys.refreshToken)
}

export async function saveTokens(access: string, refresh?: string): Promise<void> {
  await setItem(APP_CONFIG.storageKeys.accessToken, access)
  if (refresh) {
    await setItem(APP_CONFIG.storageKeys.refreshToken, refresh)
  }
}

export async function clearTokens(): Promise<void> {
  await removeItem(APP_CONFIG.storageKeys.accessToken)
  await removeItem(APP_CONFIG.storageKeys.refreshToken)
}

export async function getDeviceId(): Promise<string> {
  const existing = await getItem(APP_CONFIG.storageKeys.deviceId)
  if (existing) return existing
  const generated = `mob-${Platform.OS}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  await setItem(APP_CONFIG.storageKeys.deviceId, generated)
  return generated
}

export async function getCachedUser(): Promise<string | null> {
  return getItem(APP_CONFIG.storageKeys.authUser)
}

export async function setCachedUser(json: string | null): Promise<void> {
  if (json) await setItem(APP_CONFIG.storageKeys.authUser, json)
  else await removeItem(APP_CONFIG.storageKeys.authUser)
}

export async function getSavedTheme(): Promise<'light' | 'dark' | 'system'> {
  const val = await getItem(APP_CONFIG.storageKeys.theme)
  if (val === 'light' || val === 'dark' || val === 'system') return val
  return 'light'
}

export async function saveTheme(mode: 'light' | 'dark' | 'system'): Promise<void> {
  await setItem(APP_CONFIG.storageKeys.theme, mode)
}
