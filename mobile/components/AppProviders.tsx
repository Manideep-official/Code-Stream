import React, { useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore, useUIStore } from '../store'
import { api } from '../services/api'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      gcTime: 5 * 60 * 1000,
      retry: 1,
    },
  },
})

export function AppProviders({ children }: { children: React.ReactNode }) {
  const hydrate = useAuthStore((s) => s.hydrate)
  const logout = useAuthStore((s) => s.logout)
  const hydrateTheme = useUIStore((s) => s.hydrateTheme)

  useEffect(() => {
    hydrateTheme()
    hydrate()
    api.setUnauthorizedHandler(() => {
      queryClient.clear()
      logout().catch(() => {})
    })
  }, [hydrate, hydrateTheme, logout])

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
