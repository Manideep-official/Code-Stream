import { useMMKV } from 'react-native-mmkv'

export function useMMKVStorage() {
  const storage = useMMKV()

  return {
    getString: (key: string): string | undefined => storage.getString(key),
    set: (key: string, value: string): void => { storage.set(key, value) },
    remove: (key: string): boolean => storage.remove(key),
    clearAll: (): void => { storage.clearAll() },
    getAllKeys: (): string[] => storage.getAllKeys(),
    contains: (key: string): boolean => storage.contains(key),
  }
}