import React, { useEffect } from 'react'
import { View } from 'react-native'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import * as SplashScreen from 'expo-splash-screen'
import { AppProviders } from '../components/AppProviders'
import { ToastHost } from '../components/ToastHost'
import { useTheme } from '../hooks/useTheme'

SplashScreen.preventAutoHideAsync().catch(() => {})

function RootNavigator() {
  const { colors, isDark } = useTheme()

  useEffect(() => {
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {})
    }, 250)
    return () => clearTimeout(timer)
  }, [])

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          gestureEnabled: true,
          fullScreenGestureEnabled: true,
          animation: 'slide_from_right',
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/login" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="(auth)/register" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="(auth)/forgot-password" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="(auth)/reset-password" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="(auth)/verify-email" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="courses/[slug]" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="courses/learn" options={{ animation: 'slide_from_bottom', gestureEnabled: true }} />
        <Stack.Screen name="pricing" options={{ animation: 'slide_from_bottom', presentation: 'modal' }} />
      </Stack>
      <ToastHost />
    </>
  )
}

export default function RootLayout() {
  return (
    <View style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppProviders>
          <RootNavigator />
        </AppProviders>
      </SafeAreaProvider>
    </View>
  )
}
