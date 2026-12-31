export interface ThemeColors {
  bg: string
  bgSecondary: string
  bgTertiary: string
  card: string
  border: string
  text: string
  textSecondary: string
  textMuted: string
  primary: string
  primaryDark: string
  primarySoft: string
  navy: string
  success: string
  successSoft: string
  warning: string
  warningSoft: string
  error: string
  errorSoft: string
  tabBar: string
  tabBorder: string
  white: string
  black: string
  overlay: string
}

export const LIGHT_THEME: ThemeColors = {
  bg: '#f4f9fc',
  bgSecondary: '#edf4f8',
  bgTertiary: '#e3edf3',
  card: '#ffffff',
  border: '#d6e3ec',
  text: '#102a43',
  textSecondary: '#334e68',
  textMuted: '#627d98',
  primary: '#08a89b',
  primaryDark: '#07877e',
  primarySoft: '#dff8f4',
  navy: '#102a43',
  success: '#16a34a',
  successSoft: '#dcfce7',
  warning: '#d97706',
  warningSoft: '#fef3c7',
  error: '#dc2626',
  errorSoft: '#fee2e2',
  tabBar: '#ffffff',
  tabBorder: '#d6e3ec',
  white: '#ffffff',
  black: '#000000',
  overlay: 'rgba(10, 28, 46, 0.55)',
}

export const DARK_THEME: ThemeColors = {
  bg: '#071422',
  bgSecondary: '#0a1c2e',
  bgTertiary: '#102a43',
  card: '#0f253a',
  border: '#203b54',
  text: '#f0f4f8',
  textSecondary: '#bcccdc',
  textMuted: '#829ab1',
  primary: '#08a89b',
  primaryDark: '#3cd0be',
  primarySoft: 'rgba(8, 168, 155, 0.16)',
  navy: '#f0f4f8',
  success: '#22c55e',
  successSoft: 'rgba(34, 197, 94, 0.16)',
  warning: '#f59e0b',
  warningSoft: 'rgba(245, 158, 11, 0.16)',
  error: '#ef4444',
  errorSoft: 'rgba(239, 68, 68, 0.16)',
  tabBar: '#0a1c2e',
  tabBorder: '#1a3650',
  white: '#ffffff',
  black: '#000000',
  overlay: 'rgba(0, 0, 0, 0.65)',
}

export function formatDurationShort(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0))
  const hours = Math.floor(s / 3600)
  const mins = Math.floor((s % 3600) / 60)
  const secs = s % 60
  if (hours > 0) return `${hours}h ${mins}m`
  if (mins > 0) return `${mins}m`
  return `${secs}s`
}

export function formatPrice(amount: number, currency = 'INR'): string {
  if (currency.toUpperCase() === 'INR') {
    return `₹${Math.round(amount).toLocaleString('en-IN')}`
  }
  return `${currency.toUpperCase()} ${amount.toFixed(2)}`
}
