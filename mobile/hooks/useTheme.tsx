import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { useUIStore } from '../store'
import { Appearance, ColorSchemeName } from 'react-native'

type Theme = 'light' | 'dark' | 'system'

interface ThemeContextType {
  theme: Theme
  setTheme: (theme: Theme) => void
  resolvedTheme: 'light' | 'dark'
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { theme, setTheme } = useUIStore()
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('dark')
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    updateResolvedTheme(theme)
  }, [theme])

  useEffect(() => {
    if (!mounted) return

    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      if (theme === 'system') {
        updateResolvedTheme('system')
      }
    })

    return () => subscription.remove()
  }, [theme, mounted])

  function updateResolvedTheme(newTheme: Theme) {
    let resolved: 'light' | 'dark'

    if (newTheme === 'system') {
      resolved = Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'
    } else {
      resolved = newTheme
    }

    setResolvedTheme(resolved)
  }

  if (!mounted) {
    return (
      <ThemeContext.Provider value={{ theme: 'system', setTheme: () => {}, resolvedTheme: 'dark' }}>
        {children}
      </ThemeContext.Provider>
    )
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}