import { useColorScheme } from 'react-native'
import { DARK_THEME, LIGHT_THEME, type ThemeColors } from '../constants/theme'
import { useUIStore } from '../store'

export function useTheme(): {
  colors: ThemeColors
  isDark: boolean
  themeMode: 'light' | 'dark' | 'system'
  setThemeMode: (mode: 'light' | 'dark' | 'system') => Promise<void>
} {
  const systemScheme = useColorScheme()
  const { themeMode, setThemeMode } = useUIStore()
  const isDark = themeMode === 'system' ? systemScheme === 'dark' : themeMode === 'dark'
  return {
    colors: isDark ? DARK_THEME : LIGHT_THEME,
    isDark,
    themeMode,
    setThemeMode,
  }
}
