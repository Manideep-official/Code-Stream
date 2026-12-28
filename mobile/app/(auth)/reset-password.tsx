import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Linking } from 'react-native'
import { Link, useRouter, useLocalSearchParams } from 'expo-router'
import { api } from '../../services/api'
import type { ApiResponse } from '../../services/apiTypes'
import { Button, Input, Card } from '../../components/ui'
import { Lock, Eye, EyeOff, CheckCircle, ChevronLeft } from 'lucide-react-native'
import React from 'react'

export default function ResetPasswordScreen() {
  const router = useRouter()
  const { token } = useLocalSearchParams<{ token?: string }>()

  const [password, setPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [submitted, setSubmitted] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [touched, setTouched] = React.useState<Record<string, boolean>>({})

  React.useEffect(() => {
    if (!token) {
      require('react-native-toast-message').show({ type: 'error', text1: 'Invalid or missing reset token' })
      router.push('/auth/forgot-password')
    }
  }, [token, router])

  const validateField = (name: string, value: string, passwordOverride?: string) => {
    if (name === 'password') {
      if (!value) return 'Password is required'
      if (value.length < 8) return 'Password must be at least 8 characters'
      if (!/[A-Z]/.test(value)) return 'Must contain at least one uppercase letter'
      if (!/[a-z]/.test(value)) return 'Must contain at least one lowercase letter'
      if (!/[0-9]/.test(value)) return 'Must contain at least one number'
      if (!/[!@#$%^&*]/.test(value)) return 'Must contain at least one special character'
    }
    if (name === 'confirmPassword') {
      if (!value) return 'Please confirm your password'
      if (value !== (passwordOverride ?? password)) return 'Passwords do not match'
    }
    return ''
  }

  const handleChange = (name: string, value: string) => {
    if (name === 'password') setPassword(value)
    else setConfirmPassword(value)

    if (touched[name]) {
      const error = validateField(name, value)
      setErrors((prev) => ({ ...prev, [name]: error }))
    }
    if (name === 'password' && touched.confirmPassword) {
      const confirmError = validateField('confirmPassword', confirmPassword, value)
      setErrors((prev) => ({ ...prev, confirmPassword: confirmError }))
    }
  }

  const handleBlur = (name: string) => {
    setTouched((prev) => ({ ...prev, [name]: true }))
    const error = validateField(name, name === 'password' ? password : confirmPassword)
    setErrors((prev) => ({ ...prev, [name]: error }))
  }

  const validateForm = () => {
    let isValid = true
    const newErrors: Record<string, string> = {}

    const passwordError = validateField('password', password)
    if (passwordError) {
      newErrors.password = passwordError
      isValid = false
    }

    const confirmError = validateField('confirmPassword', confirmPassword)
    if (confirmError) {
      newErrors.confirmPassword = confirmError
      isValid = false
    }

    setErrors(newErrors)
    setTouched({ password: true, confirmPassword: true })
    return isValid
  }

  const handleSubmit = async () => {
    if (!validateForm() || !token) return

    setIsLoading(true)
    try {
      const response = await api.post<ApiResponse<{ message: string }>>('/auth/confirm_password_reset/', {
        token,
        new_password: password,
        new_password_confirm: confirmPassword,
      })

      if (response.success) {
        setSubmitted(true)
        require('react-native-toast-message').show({ type: 'success', text1: 'Password has been reset successfully' })
      } else {
        require('react-native-toast-message').show({ type: 'error', text1: response.error?.message || 'Failed to reset password' })
      }
    } catch (error: any) {
      require('react-native-toast-message').show({ type: 'error', text1: error.response?.data?.error?.message || 'Failed to reset password' })
    } finally {
      setIsLoading(false)
    }
  }

  if (submitted) {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <View style={styles.successContainer}>
          <View style={styles.successIcon}>
            <CheckCircle color="#22c55e" size={64} />
          </View>
          <Text style={styles.successTitle}>Password Reset Complete</Text>
          <Text style={styles.successSubtitle}>Your password has been successfully updated.</Text>
          <Button style={styles.successButton} onPress={() => router.push('/auth/login')}>
            Sign In with New Password
          </Button>
        </View>
      </KeyboardAvoidingView>
    )
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.push('/auth/forgot-password')} style={styles.backButton}>
            <ChevronLeft color="#f8fafc" size={24} />
          </TouchableOpacity>
          <Link href="/" style={styles.logo}>
            <View style={styles.logoIcon}>
              <Text style={styles.logoText}>CS</Text>
            </View>
            <Text style={styles.logoTitle}>CodeStream</Text>
          </Link>
          <Text style={styles.title}>Reset your password</Text>
          <Text style={styles.subtitle}>Enter your new password below</Text>
        </View>

        <Card style={styles.card}>
          <View style={styles.form}>
            <Input
              label="New Password"
              name="password"
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={(text) => handleChange('password', text)}
              onBlur={() => handleBlur('password')}
              error={touched.password ? errors.password : undefined}
              placeholder="••••••••"
              leftIcon={<Lock color="#64748b" size={20} />}
              rightIcon={
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff color="#64748b" size={20} /> : <Eye color="#64748b" size={20} />}
                </TouchableOpacity>
              }
              disabled={isLoading}
            />

            <Input
              label="Confirm New Password"
              name="confirmPassword"
              secureTextEntry={!showConfirmPassword}
              value={confirmPassword}
              onChangeText={(text) => handleChange('confirmPassword', text)}
              onBlur={() => handleBlur('confirmPassword')}
              error={touched.confirmPassword ? errors.confirmPassword : undefined}
              placeholder="••••••••"
              leftIcon={<Lock color="#64748b" size={20} />}
              rightIcon={
                <TouchableOpacity
                  onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  accessibilityLabel={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? <EyeOff color="#64748b" size={20} /> : <Eye color="#64748b" size={20} />}
                </TouchableOpacity>
              }
              disabled={isLoading}
            />

            <Button style={styles.submitButton} onPress={handleSubmit} disabled={isLoading} loading={isLoading}>
              Reset Password
            </Button>

            <View style={styles.footer}>
              <TouchableOpacity onPress={() => router.push('/auth/login')}>
                <Text style={styles.footerLink}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 40,
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 32,
  },
  backButton: {
    padding: 8,
  },
  logo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 24,
  },
  logoIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 20,
    fontWeight: '800',
    color: 'white',
  },
  logoTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#f8fafc',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#f8fafc',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#94a3b8',
  },
  card: {
    width: '100%',
  },
  form: {
    gap: 20,
  },
  submitButton: {
    marginTop: 8,
  },
  footer: {
    marginTop: 24,
  },
  footerLink: {
    fontSize: 14,
    color: '#3b82f6',
    fontWeight: '600',
    textAlign: 'center',
  },
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  successIcon: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 16,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 24,
  },
  successButton: {
    width: '100%',
    marginTop: 8,
  },
})