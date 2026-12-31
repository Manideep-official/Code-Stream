import React, { useRef } from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import { Eye, EyeOff } from 'lucide-react-native'
import { useTheme } from '../hooks/useTheme'
import { triggerHaptic } from '../store'

export interface AppButtonProps {
  title: string
  onPress: () => void
  variant?: 'primary' | 'outline' | 'ghost' | 'destructive'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  disabled?: boolean
  icon?: React.ReactNode
  style?: StyleProp<ViewStyle>
  fullWidth?: boolean
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  style,
  fullWidth = false,
}: AppButtonProps) {
  const { colors } = useTheme()
  const isDisabled = disabled || loading

  const bg =
    variant === 'primary'
      ? colors.primary
      : variant === 'destructive'
        ? colors.error
        : variant === 'outline'
          ? colors.card
          : 'transparent'

  const border =
    variant === 'outline'
      ? colors.border
      : variant === 'primary'
        ? colors.primary
        : variant === 'destructive'
          ? colors.error
          : 'transparent'

  const textColor =
    variant === 'primary' || variant === 'destructive' ? colors.white : colors.text

  const height = size === 'sm' ? 40 : size === 'lg' ? 52 : 46

  return (
    <Pressable
      onPress={() => {
        if (isDisabled) return
        triggerHaptic('light')
        onPress()
      }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          borderColor: border,
          minHeight: height,
          paddingHorizontal: size === 'sm' ? 14 : 18,
          opacity: isDisabled ? 0.55 : pressed ? 0.86 : 1,
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <View style={styles.buttonInner}>
          {icon}
          <Text style={[styles.buttonText, { color: textColor, fontSize: size === 'sm' ? 13 : 15 }]}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  )
}

export function AppCard({
  children,
  style,
}: {
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const { colors } = useTheme()
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}

export function AppBadge({
  label,
  tone = 'primary',
}: {
  label: string
  tone?: 'primary' | 'success' | 'warning' | 'error' | 'neutral'
}) {
  const { colors } = useTheme()
  const palette =
    tone === 'success'
      ? { bg: colors.successSoft, fg: colors.success }
      : tone === 'warning'
        ? { bg: colors.warningSoft, fg: colors.warning }
        : tone === 'error'
          ? { bg: colors.errorSoft, fg: colors.error }
          : tone === 'neutral'
            ? { bg: colors.bgTertiary, fg: colors.textSecondary }
            : { bg: colors.primarySoft, fg: colors.primaryDark }

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeText, { color: palette.fg }]}>{label}</Text>
    </View>
  )
}

export interface AppInputProps extends TextInputProps {
  label?: string
  error?: string
  leftIcon?: React.ReactNode
  isPassword?: boolean
}

export function AppInput({
  label,
  error,
  leftIcon,
  isPassword = false,
  secureTextEntry,
  style,
  ...props
}: AppInputProps) {
  const { colors } = useTheme()
  const [hidden, setHidden] = React.useState(true)

  return (
    <View style={styles.inputGroup}>
      {label ? <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text> : null}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: colors.card,
            borderColor: error ? colors.error : colors.border,
          },
        ]}
      >
        {leftIcon ? <View style={styles.leftIcon}>{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isPassword ? hidden : secureTextEntry}
          style={[styles.input, { color: colors.text }, style]}
          {...props}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            style={styles.eyeBtn}
          >
            {hidden ? <Eye size={19} color={colors.textMuted} /> : <EyeOff size={19} color={colors.textMuted} />}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text> : null}
    </View>
  )
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  error,
}: {
  value: string
  onChange: (code: string) => void
  length?: number
  error?: string
}) {
  const { colors } = useTheme()
  const refs = useRef<Array<React.ComponentRef<typeof TextInput> | null>>([])
  const digits = Array.from({ length }, (_, idx) => value[idx] || '')

  const handleChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '')
    if (!cleaned) {
      const next = digits.slice()
      next[idx] = ''
      onChange(next.join(''))
      return
    }
    const next = digits.slice()
    for (let i = 0; i < cleaned.length && idx + i < length; i++) {
      next[idx + i] = cleaned[i]
    }
    onChange(next.join(''))
    refs.current[Math.min(idx + cleaned.length, length - 1)]?.focus()
  }

  return (
    <View>
      <View style={styles.otpRow}>
        {digits.map((digit, idx) => (
          <TextInput
            key={idx}
            ref={(el) => {
              refs.current[idx] = el
            }}
            value={digit}
            onChangeText={(txt) => handleChange(idx, txt)}
            onKeyPress={({ nativeEvent }) => {
              if (nativeEvent.key === 'Backspace' && !digit && idx > 0) {
                refs.current[idx - 1]?.focus()
              }
            }}
            keyboardType="number-pad"
            textContentType={idx === 0 ? 'oneTimeCode' : 'none'}
            maxLength={idx === 0 ? length : 1}
            style={[
              styles.otpBox,
              {
                backgroundColor: digit ? colors.primarySoft : colors.card,
                borderColor: error ? colors.error : digit ? colors.primary : colors.border,
                color: colors.text,
              },
            ]}
            accessibilityLabel={`OTP digit ${idx + 1}`}
          />
        ))}
      </View>
      {error ? <Text style={[styles.errorText, { color: colors.error, textAlign: 'center' }]}>{error}</Text> : null}
    </View>
  )
}

export function ProgressBar({ value, height = 8 }: { value: number; height?: number }) {
  const { colors } = useTheme()
  const clamped = Math.max(0, Math.min(100, Number(value) || 0))
  return (
    <View style={[styles.progressTrack, { backgroundColor: colors.bgTertiary, height }]}>
      <View
        style={[
          styles.progressFill,
          { backgroundColor: clamped === 100 ? colors.success : colors.primary, width: `${clamped}%` },
        ]}
      />
    </View>
  )
}

export function EmptyState({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: React.ReactNode
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  const { colors } = useTheme()
  return (
    <View style={styles.emptyWrap}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.bgTertiary }]}>{icon}</View>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>{title}</Text>
      {subtitle ? <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>{subtitle}</Text> : null}
      {action ? <View style={{ marginTop: 16 }}>{action}</View> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonText: {
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  inputGroup: {
    width: '100%',
    gap: 6,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 48,
    paddingHorizontal: 12,
  },
  leftIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  eyeBtn: {
    padding: 6,
    marginLeft: 4,
  },
  errorText: {
    fontSize: 12.5,
    marginTop: 2,
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  otpBox: {
    flex: 1,
    maxWidth: 48,
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
  },
  progressTrack: {
    width: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 42,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
})
