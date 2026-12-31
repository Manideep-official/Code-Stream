import React, { useState } from 'react'
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ArrowLeft, Lock, Mail, Phone, ShieldCheck, User } from 'lucide-react-native'
import { BrandLogo } from '../../components/BrandLogo'
import { AppButton, AppCard, AppInput, OtpInput } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api } from '../../services/api'
import { useAuthStore, useUIStore } from '../../store'
import { APP_CONFIG } from '../../constants/config'

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91', digits: 10 },
  { code: '+1', label: 'US +1', digits: 10 },
  { code: '+44', label: 'UK +44', digits: 10 },
  { code: '+61', label: 'AU +61', digits: 9 },
  { code: '+971', label: 'AE +971', digits: 9 },
]

export default function RegisterScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const loginWithTokens = useAuthStore((s) => s.loginWithTokens)
  const showToast = useUIStore((s) => s.showToast)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [countryIdx, setCountryIdx] = useState(0)
  const [phoneDigits, setPhoneDigits] = useState('')
  const [email, setEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [verificationToken, setVerificationToken] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [otpBusy, setOtpBusy] = useState(false)

  const country = COUNTRY_CODES[countryIdx]

  const passwordError =
    password.length > 0 && password.length < 8
      ? 'Use at least 8 characters'
      : password.length > 0 && !/[A-Z]/.test(password)
        ? 'Include at least one uppercase letter'
        : password.length > 0 && !/[0-9]/.test(password)
          ? 'Include at least one number'
          : undefined

  const handleSendOtp = async () => {
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail.includes('@')) {
      showToast('Enter a valid email first', 'error')
      return
    }
    setOtpBusy(true)
    try {
      await api.sendOtp(cleanEmail, 'signup_verify')
      setOtpSent(true)
      showToast('Verification OTP sent to your email', 'success')
    } catch (err) {
      showToast(api.extractError(err, 'Failed to send OTP'), 'error')
    } finally {
      setOtpBusy(false)
    }
  }

  const handleVerifyOtp = async () => {
    if (otpCode.length !== 6) {
      showToast('Enter the 6-digit code', 'error')
      return
    }
    setOtpBusy(true)
    try {
      const res = await api.verifyOtp(email.trim().toLowerCase(), otpCode, 'signup_verify')
      const token =
        res?.data?.email_verification_token ||
        res?.data?.verification_token ||
        res?.data?.token
      if (token) {
        setVerificationToken(token)
        showToast('Email verified!', 'success')
      } else {
        showToast('Verification failed', 'error')
      }
    } catch (err) {
      showToast(api.extractError(err, 'Invalid or expired OTP'), 'error')
    } finally {
      setOtpBusy(false)
    }
  }

  const handleRegister = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      showToast('Enter your first and last name', 'error')
      return
    }
    if (phoneDigits.length !== country.digits) {
      showToast(`Enter a valid ${country.digits}-digit mobile number`, 'error')
      return
    }
    if (!verificationToken) {
      showToast('Please verify your email with OTP first', 'error')
      return
    }
    if (passwordError || !password) {
      showToast(passwordError || 'Enter a strong password', 'error')
      return
    }
    if (password !== passwordConfirm) {
      showToast('Passwords do not match', 'error')
      return
    }

    setLoading(true)
    try {
      const res = await api.register({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim().toLowerCase(),
        phone: `${country.code}${phoneDigits}`,
        password,
        password_confirm: passwordConfirm,
        email_verification_token: verificationToken,
      })
      if (res.data?.access && res.data?.user) {
        await loginWithTokens(res.data.user, res.data.access, res.data.refresh)
        showToast('Account created! Welcome to MadhuTechSkills.', 'success')
        router.replace('/(tabs)/dashboard')
      } else {
        showToast('Account created! Please sign in.', 'success')
        router.replace('/(auth)/login')
      }
    } catch (err) {
      showToast(api.extractError(err, 'Could not create account'), 'error')
    } finally {
      setLoading(false)
    }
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
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/login'))}
            hitSlop={12}
            style={styles.backBtn}
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>

          <View style={styles.brandWrap}>
            <BrandLogo size="md" />
            <Text style={[styles.title, { color: colors.text }]}>Create your account</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              One membership unlocks every course on MadhuTechSkills
            </Text>
          </View>

          <AppCard style={styles.card}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <AppInput
                  label="First Name"
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="First"
                  leftIcon={<User size={17} color={colors.textMuted} />}
                />
              </View>
              <View style={{ flex: 1 }}>
                <AppInput
                  label="Last Name"
                  value={lastName}
                  onChangeText={setLastName}
                  placeholder="Last"
                />
              </View>
            </View>

            {/* Country code + Phone */}
            <View style={{ gap: 6 }}>
              <Text style={{ color: colors.textSecondary, fontSize: 13.5, fontWeight: '600' }}>
                Mobile Number
              </Text>
              <View style={styles.row}>
                <Pressable
                  onPress={() => setCountryIdx((i) => (i + 1) % COUNTRY_CODES.length)}
                  style={[styles.countryBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13.5 }}>
                    {country.label}
                  </Text>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <AppInput
                    value={phoneDigits}
                    onChangeText={(t) => setPhoneDigits(t.replace(/\D/g, '').slice(0, country.digits))}
                    placeholder={`${country.digits} digits`}
                    keyboardType="phone-pad"
                    leftIcon={<Phone size={17} color={colors.textMuted} />}
                  />
                </View>
              </View>
            </View>

            {/* Email + OTP */}
            <AppInput
              label="Email"
              value={email}
              onChangeText={(t) => {
                setEmail(t)
                if (verificationToken) setVerificationToken('')
              }}
              editable={!verificationToken}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon={<Mail size={17} color={colors.textMuted} />}
            />

            {verificationToken ? (
              <View style={[styles.verifiedBox, { backgroundColor: colors.successSoft }]}>
                <ShieldCheck size={17} color={colors.success} />
                <Text style={{ color: colors.success, fontSize: 13, fontWeight: '700' }}>
                  Email verified
                </Text>
              </View>
            ) : otpSent ? (
              <View style={[styles.otpWrap, { backgroundColor: colors.bgSecondary, borderColor: colors.border }]}>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, textAlign: 'center' }}>
                  Enter the 6-digit code sent to {email.trim().toLowerCase()}
                </Text>
                <OtpInput value={otpCode} onChange={setOtpCode} />
                <AppButton
                  title="Verify Email"
                  size="sm"
                  onPress={handleVerifyOtp}
                  loading={otpBusy}
                  fullWidth
                />
                <AppButton
                  title="Resend Code"
                  variant="ghost"
                  size="sm"
                  onPress={handleSendOtp}
                  disabled={otpBusy}
                />
              </View>
            ) : (
              <AppButton
                title="Send Verification OTP"
                variant="outline"
                size="sm"
                onPress={handleSendOtp}
                loading={otpBusy}
                fullWidth
              />
            )}

            <AppInput
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Min 8 chars, uppercase & number"
              isPassword
              error={passwordError}
              leftIcon={<Lock size={17} color={colors.textMuted} />}
            />

            <AppInput
              label="Confirm Password"
              value={passwordConfirm}
              onChangeText={setPasswordConfirm}
              placeholder="Re-enter password"
              isPassword
              error={
                passwordConfirm && password !== passwordConfirm
                  ? 'Passwords do not match'
                  : undefined
              }
              leftIcon={<Lock size={17} color={colors.textMuted} />}
            />

            <AppButton
              title="Create Account"
              onPress={handleRegister}
              loading={loading}
              size="lg"
              fullWidth
            />

            <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18 }}>
              By creating an account, you agree to our{' '}
              <Text
                style={{ color: colors.primary, fontWeight: '600' }}
                onPress={() => Linking.openURL(`${APP_CONFIG.webUrl}/terms`)}
              >
                Terms
              </Text>{' '}
              and{' '}
              <Text
                style={{ color: colors.primary, fontWeight: '600' }}
                onPress={() => Linking.openURL(`${APP_CONFIG.webUrl}/privacy`)}
              >
                Privacy Policy
              </Text>
              .
            </Text>
          </AppCard>

          <View style={styles.footer}>
            <Text style={{ color: colors.textMuted, fontSize: 14 }}>Already have an account? </Text>
            <Pressable onPress={() => router.replace('/(auth)/login')} hitSlop={8}>
              <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '700' }}>Sign In</Text>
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
    paddingVertical: 14,
    maxWidth: 500,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  brandWrap: {
    alignItems: 'center',
    gap: 6,
    marginBottom: 18,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 6,
  },
  subtitle: {
    fontSize: 13.5,
    textAlign: 'center',
  },
  card: {
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
  },
  countryBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  verifiedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
  },
  otpWrap: {
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
    paddingBottom: 24,
  },
})
