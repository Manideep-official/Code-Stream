import { useMMKVStorage } from './useMMKVStorage'

// Create a singleton storage instance
let mmkvStorageInstance: ReturnType<typeof useMMKVStorage> | null = null

export function getMMKVStorage() {
  if (!mmkvStorageInstance) {
    mmkvStorageInstance = useMMKVStorage()
  }
  return mmkvStorageInstance
}

// For use in Zustand persist middleware (needs synchronous API)
export const mmkvStorage = {
  getItem: (name: string): string | null => {
    const storage = getMMKVStorage()
    return storage.getString(name) || null
  },
  setItem: (name: string, value: string): void => {
    const storage = getMMKVStorage()
    storage.set(name, value)
  },
  removeItem: (name: string): void => {
    const storage = getMMKVStorage()
    storage.remove(name)
  },
  clear: (): void => {
    const storage = getMMKVStorage()
    storage.clearAll()
  },
}