import React, { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ArrowLeft, CheckCircle2, Lock, Mail, ShieldCheck } from 'lucide-react-native'
import { BrandLogo } from '../../components/BrandLogo'
import { AppButton, AppCard, AppInput, OtpInput } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api } from '../../services/api'
import { useAuthStore, useUIStore } from '../../store'
import { isMobileGoogleAuthReady } from '../../constants/config'

export default function LoginScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const loginWithTokens = useAuthStore((s) => s.loginWithTokens)
  const showToast = useUIStore((s) => s.showToast)

  const [mode, setMode] = useState<'password' | 'otp'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [notFoundError, setNotFoundError] = useState(false)

  const handlePasswordLogin = async () => {
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !password) {
      showToast('Enter your email and password', 'error')
      return
    }
    setLoading(true)
    try {
      const res = await api.login(cleanEmail, password)
      if (res.data?.access && res.data?.user) {
        await loginWithTokens(res.data.user, res.data.access, res.data.refresh)
        showToast(`Welcome back, ${res.data.user.first_name || 'Learner'}!`, 'success')
        router.replace('/(tabs)/dashboard')
      } else {
        showToast('Invalid credentials', 'error')
      }
    } catch (err) {
      showToast(api.extractError(err, 'Invalid email or password'), 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleSendOtp = async () => {
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail.includes('@')) {
      showToast('Enter a valid email address', 'error')
      return
    }
    setNotFoundError(false)
    setLoading(true)
    try {
      await api.sendOtp(cleanEmail, 'login_otp')
      setOtpSent(true)
      showToast('6-digit sign-in code sent to your email', 'success')
    } catch (err: any) {
      if (err?.response?.status === 404) {
        setNotFoundError(true)
        showToast('No account found for this email. Create one first.', 'error')
      } else {
        showToast(api.extractError(err, 'Could not send OTP'), 'error')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtp = async () => {
    if (otpCode.length !== 6) {
      showToast('Enter the 6-digit code', 'error')
      return
    }
    setLoading(true)
    try {
      const res = await api.verifyOtp(email.trim().toLowerCase(), otpCode, 'login_otp')
      const data = res?.data ?? res
      if (data?.access && data?.user) {
        await loginWithTokens(data.user, data.access, data.refresh)
        showToast('Signed in successfully!', 'success')
        router.replace('/(tabs)/dashboard')
      } else {
        showToast('Verification failed', 'error')
      }
    } catch (err) {
      showToast(api.extractError(err, 'Invalid or expired code'), 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleGooglePress = () => {
    if (!isMobileGoogleAuthReady()) {
      showToast('Set EXPO_PUBLIC_GOOGLE_*_CLIENT_ID in mobile/.env to enable native Google Sign-In', 'info')
      return
    }
    showToast('Use Email/Password or Email OTP while Google OAuth client is pending', 'info')
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
            hitSlop={12}
            style={styles.backBtn}
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>

          <View style={styles.brandWrap}>
            <BrandLogo size="lg" />
            <Text style={[styles.title, { color: colors.text }]}>Welcome back</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              Sign in to continue your learning journey
            </Text>
          </View>

          <AppCard style={styles.card}>
            {/* Mode Switcher */}
            <View style={[styles.switcher, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}>
              <Pressable
                onPress={() => {
                  setMode('password')
                  setNotFoundError(false)
                }}
                style={[styles.switchTab, mode === 'password' && { backgroundColor: colors.card }]}
              >
                <Text
                  style={[
                    styles.switchText,
                    { color: mode === 'password' ? colors.text : colors.textMuted },
                  ]}
                >
                  Password
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMode('otp')
                  setOtpSent(false)
                  setOtpCode('')
                }}
                style={[styles.switchTab, mode === 'otp' && { backgroundColor: colors.card }]}
              >
                <Text
                  style={[
                    styles.switchText,
                    { color: mode === 'otp' ? colors.text : colors.textMuted },
                  ]}
                >
                  Email OTP
                </Text>
              </Pressable>
            </View>

            <AppInput
              label="Email"
              value={email}
              onChangeText={(t) => {
                setEmail(t)
                if (notFoundError) setNotFoundError(false)
              }}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              leftIcon={<Mail size={18} color={colors.textMuted} />}
            />

            {mode === 'password' ? (
              <>
                <AppInput
                  label="Password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  isPassword
                  autoComplete="password"
                  leftIcon={<Lock size={18} color={colors.textMuted} />}
                />
                <Pressable
                  onPress={() => router.push('/(auth)/forgot-password')}
                  style={{ alignSelf: 'flex-end' }}
                  hitSlop={8}
                >
                  <Text style={{ color: colors.primary, fontSize: 13.5, fontWeight: '600' }}>
                    Forgot password?
                  </Text>
                </Pressable>
                <AppButton
                  title="Sign In"
                  onPress={handlePasswordLogin}
                  loading={loading}
                  size="lg"
                  fullWidth
                />
              </>
            ) : (
              <>
                {notFoundError ? (
                  <View style={[styles.alertBox, { backgroundColor: colors.errorSoft, borderColor: colors.error }]}>
                    <Text style={{ color: colors.error, fontSize: 13, fontWeight: '600' }}>
                      No account found for this email.
                    </Text>
                    <Pressable onPress={() => router.push('/(auth)/register')} hitSlop={8}>
                      <Text style={{ color: colors.primaryDark, fontSize: 13, fontWeight: '700', marginTop: 4 }}>
                        Create an account →
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {otpSent ? (
                  <View style={{ gap: 14 }}>
                    <View style={[styles.infoPill, { backgroundColor: colors.primarySoft }]}>
                      <ShieldCheck size={16} color={colors.primaryDark} />
                      <Text style={{ color: colors.primaryDark, fontSize: 12.5, fontWeight: '600', flex: 1 }}>
                        Code sent to {email.trim().toLowerCase()}
                      </Text>
                    </View>
                    <OtpInput value={otpCode} onChange={setOtpCode} />
                    <AppButton
                      title="Verify & Sign In"
                      onPress={handleVerifyOtp}
                      loading={loading}
                      size="lg"
                      fullWidth
                    />
                    <AppButton
                      title="Resend Code"
                      variant="ghost"
                      size="sm"
                      onPress={handleSendOtp}
                      disabled={loading}
                    />
                  </View>
                ) : (
                  <AppButton
                    title="Send Sign-In OTP"
                    onPress={handleSendOtp}
                    loading={loading}
                    size="lg"
                    fullWidth
                  />
                )}
              </>
            )}

            <View style={styles.dividerRow}>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>Or continue with</Text>
              <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            </View>

            <AppButton
              title="Sign in with Google"
              variant="outline"
              onPress={handleGooglePress}
              icon={<CheckCircle2 size={18} color={colors.primary} />}
              fullWidth
            />
          </AppCard>

          <View style={styles.footer}>
            <Text style={{ color: colors.textMuted, fontSize: 14 }}>Don't have an account? </Text>
            <Pressable onPress={() => router.push('/(auth)/register')} hitSlop={8}>
              <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '700' }}>Create one</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  brandWrap: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 22,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    marginTop: 6,
  },
  subtitle: {
    fontSize: 14.5,
    textAlign: 'center',
  },
  card: {
    gap: 14,
  },
  switcher: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  switchTab: {
    flex: 1,
    minHeight: 38,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchText: {
    fontSize: 14,
    fontWeight: '700',
  },
  alertBox: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  infoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 22,
    paddingBottom: 16,
  },
})
