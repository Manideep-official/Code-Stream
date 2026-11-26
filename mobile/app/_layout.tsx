import { useEffect } from 'react'
import { Slot } from 'expo-router'
import { Providers } from './providers'
import * as SplashScreen from 'expo-splash-screen'
import { useAuthStore } from '../store'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const { isLoading, hydrate } = useAuthStore()

  useEffect(() => {
    hydrate()
  }, [hydrate])

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync()
    }
  }, [isLoading])

  return (
    <Providers>
      <Slot />
    </Providers>
  )
}