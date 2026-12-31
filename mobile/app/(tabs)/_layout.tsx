import React from 'react'
import { Platform, useWindowDimensions } from 'react-native'
import { Tabs } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Award,
  Compass,
  Home,
  LayoutDashboard,
  Settings,
} from 'lucide-react-native'
import { useTheme } from '../../hooks/useTheme'
import { triggerHaptic } from '../../store'

export default function TabLayout() {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const isTablet = width >= 768
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 8)

  return (
    <Tabs
      screenListeners={{
        tabPress: () => triggerHaptic('selection'),
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.tabBorder,
          borderTopWidth: 1,
          height: (isTablet ? 64 : 58) + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
          paddingHorizontal: isTablet ? 40 : 4,
          elevation: 8,
          shadowColor: '#000',
          shadowOpacity: 0.06,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: -2 },
        },
        tabBarLabelStyle: {
          fontSize: isTablet ? 12.5 : 11,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Home color={color} size={size - 1} />,
        }}
      />
      <Tabs.Screen
        name="catalog"
        options={{
          title: 'Courses',
          tabBarIcon: ({ color, size }) => <Compass color={color} size={size - 1} />,
        }}
      />
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Learn',
          tabBarIcon: ({ color, size }) => <LayoutDashboard color={color} size={size - 1} />,
        }}
      />
      <Tabs.Screen
        name="certificates"
        options={{
          title: 'Awards',
          tabBarIcon: ({ color, size }) => <Award color={color} size={size - 1} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Settings color={color} size={size - 1} />,
        }}
      />
    </Tabs>
  )
}
