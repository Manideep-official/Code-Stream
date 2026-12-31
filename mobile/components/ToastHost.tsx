import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AlertCircle, CheckCircle, Info, X } from 'lucide-react-native'
import { useUIStore } from '../store'
import { useTheme } from '../hooks/useTheme'

export function ToastHost() {
  const insets = useSafeAreaInsets()
  const { colors } = useTheme()
  const { toast, clearToast } = useUIStore()

  if (!toast) return null

  const accent =
    toast.kind === 'success'
      ? colors.success
      : toast.kind === 'error'
        ? colors.error
        : colors.primary
  const Icon =
    toast.kind === 'success' ? CheckCircle : toast.kind === 'error' ? AlertCircle : Info

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrapper, { top: Math.max(insets.top + 8, 16) }]}
    >
      <Pressable
        onPress={clearToast}
        accessibilityRole="alert"
        style={[
          styles.toast,
          {
            backgroundColor: colors.card,
            borderColor: accent,
          },
        ]}
      >
        <Icon size={20} color={accent} />
        <Text style={[styles.text, { color: colors.text }]} numberOfLines={3}>
          {toast.text}
        </Text>
        <X size={16} color={colors.textMuted} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    maxWidth: 460,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  text: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
  },
})
