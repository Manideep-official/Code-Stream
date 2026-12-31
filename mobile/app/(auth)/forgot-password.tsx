import React, { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { ArrowLeft, Lock, Mail } from 'lucide-react-native'
import { BrandLogo } from '../../components/BrandLogo'
import { AppButton, AppCard, AppInput, OtpInput } from '../../components/NativeUI'
import { useTheme } from '../../hooks/useTheme'
import { api } from '../../services/api'
import { useUIStore } from '../../store'

export default function ForgotPasswordScreen() {
  const router = useRouter()
  const { colors } = useTheme()
  const showToast = useUIStore((s) => s.showToast)

  const [step, setStep] = useState<'email' | 'reset'>('email')
  const [email, setEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSend = async () => {
    const clean = email.trim().toLowerCase()
    if (!clean.includes('@')) {
      showToast('Enter a valid email address', 'error')
      return
    }
    setLoading(true)
    try {
      await api.sendOtp(clean, 'password_reset')
      setStep('reset')
      showToast('Password reset code sent to your email', 'success')
    } catch (err) {
      showToast(api.extractError(err, 'Failed to send reset code'), 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleReset = async () => {
    if (otpCode.length !== 6) {
      showToast('Enter the 6-digit OTP', 'error')
      return
    }
    if (newPassword.length < 8) {
      showToast('Password must be at least 8 characters', 'error')
      return
    }
    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match', 'error')
      return
    }
    setLoading(true)
    try {
      const verifyRes = await api.verifyOtp(email.trim().toLowerCase(), otpCode, 'password_reset')
      const resetToken = verifyRes?.data?.reset_token || verifyRes?.data?.token
      if (!resetToken) {
        showToast('Invalid or expired verification code', 'error')
        return
      }
      await api.resetPasswordWithToken({
        token: resetToken,
        new_password: newPassword,
        new_password_confirm: confirmPassword,
      })
      showToast('Password reset successfully! Please sign in.', 'success')
      router.replace('/(auth)/login')
    } catch (err) {
      showToast(api.extractError(err, 'Invalid code or password'), 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={styles.backBtn}
            accessibilityLabel="Go back"
          >
            <ArrowLeft size={22} color={colors.text} />
          </Pressable>

          <View style={styles.brandWrap}>
            <BrandLogo size="md" />
            <Text style={[styles.title, { color: colors.text }]}>Reset Password</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {step === 'email'
                ? 'We’ll send a 6-digit verification code to your email'
                : `Enter the code sent to ${email.trim().toLowerCase()}`}
            </Text>
          </View>

          <AppCard style={styles.card}>
            {step === 'email' ? (
              <>
                <AppInput
                  label="Email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  leftIcon={<Mail size={18} color={colors.textMuted} />}
                />
                <AppButton title="Send Reset Code" onPress={handleSend} loading={loading} size="lg" fullWidth />
              </>
            ) : (
              <>
                <OtpInput value={otpCode} onChange={setOtpCode} />
                <AppInput
                  label="New Password"
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="At least 8 characters"
                  isPassword
                  leftIcon={<Lock size={18} color={colors.textMuted} />}
                />
                <AppInput
                  label="Confirm Password"
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Re-enter password"
                  isPassword
                  leftIcon={<Lock size={18} color={colors.textMuted} />}
                />
                <AppButton title="Update Password" onPress={handleReset} loading={loading} size="lg" fullWidth />
                <AppButton title="Resend Code" variant="ghost" size="sm" onPress={handleSend} disabled={loading} />
              </>
            )}
          </AppCard>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 16, maxWidth: 460, width: '100%', alignSelf: 'center' },
  backBtn: { width: 44, height: 44, justifyContent: 'center' },
  brandWrap: { alignItems: 'center', gap: 6, marginBottom: 20 },
  title: { fontSize: 24, fontWeight: '800', marginTop: 6 },
  subtitle: { fontSize: 14, textAlign: 'center' },
  card: { gap: 14 },
})
