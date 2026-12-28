import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { Button, Input, Card } from '../../components/ui'
import { Mail, Lock, User, Eye, EyeOff, GitBranch, Globe, CheckCircle } from 'lucide-react-native'
import React from 'react'

const passwordRequirements = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { label: 'One number', test: (p: string) => /[0-9]/.test(p) },
  { label: 'One special character', test: (p: string) => /[!@#$%^&*]/.test(p) },
]

export default function RegisterScreen() {
  const router = useRouter()
  const { login } = useAuthStore()

  const [formData, setFormData] = React.useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    terms: false,
  })
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [showRequirements, setShowRequirements] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [touched, setTouched] = React.useState<Record<string, boolean>>({})

  const validateField = (name: string, value: string | boolean, passwordOverride?: string) => {
    const stringValue = String(value)
    switch (name) {
      case 'firstName':
        if (!stringValue.trim()) return 'First name is required'
        if (stringValue.trim().length < 2) return 'First name must be at least 2 characters'
        break
      case 'lastName':
        if (!stringValue.trim()) return 'Last name is required'
        if (stringValue.trim().length < 2) return 'Last name must be at least 2 characters'
        break
      case 'email':
        if (!stringValue) return 'Email is required'
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(stringValue)) return 'Invalid email format'
        break
      case 'password':
        if (!stringValue) return 'Password is required'
        if (stringValue.length < 8) return 'Password must be at least 8 characters'
        if (!/[A-Z]/.test(stringValue)) return 'Must contain at least one uppercase letter'
        if (!/[a-z]/.test(stringValue)) return 'Must contain at least one lowercase letter'
        if (!/[0-9]/.test(stringValue)) return 'Must contain at least one number'
        if (!/[!@#$%^&*]/.test(stringValue)) return 'Must contain at least one special character'
        break
      case 'confirmPassword':
        if (!stringValue) return 'Please confirm your password'
        if (stringValue !== (passwordOverride ?? formData.password)) return 'Passwords do not match'
        break
      case 'terms':
        if (!value) return 'You must agree to the terms'
        break
    }
    return ''
  }

  const handleChange = (name: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [name]: value }))
    if (touched[name]) {
      const error = validateField(name, value)
      setErrors((prev) => ({ ...prev, [name]: error }))
    }
    if (name === 'password' && touched.confirmPassword) {
      const confirmError = validateField('confirmPassword', formData.confirmPassword, String(value))
      setErrors((prev) => ({ ...prev, confirmPassword: confirmError }))
    }
  }

  const handleBlur = (name: string) => {
    setTouched((prev) => ({ ...prev, [name]: true }))
    const error = validateField(name, formData[name as keyof typeof formData])
    setErrors((prev) => ({ ...prev, [name]: error }))
  }

  const validateForm = () => {
    let isValid = true
    const newErrors: Record<string, string> = {}

    Object.keys(formData).forEach((key) => {
      const error = validateField(key, formData[key as keyof typeof formData])
      if (error) {
        newErrors[key] = error
        isValid = false
      }
    })

    setErrors(newErrors)
    setTouched({
      firstName: true,
      lastName: true,
      email: true,
      password: true,
      confirmPassword: true,
    })
    return isValid
  }

  const getPasswordStrength = (password: string) => {
    let score = 0
    passwordRequirements.forEach((req) => {
      if (req.test(password)) score++
    })
    return score
  }

  const handleSubmit = async () => {
    if (!validateForm()) return

    setIsLoading(true)
    try {
      const response = await api.register({
        email: formData.email,
        password: formData.password,
        password_confirm: formData.confirmPassword,
        first_name: formData.firstName,
        last_name: formData.lastName,
      })

      if (response.success && response.data) {
        login(response.data.user, response.data.access, response.data.refresh)
        require('react-native-toast-message').show({ type: 'success', text1: 'Account created! Please verify your email.' })
        router.replace('/(tabs)')
      } else {
        if (response.error?.details?.email) {
          setErrors({ email: response.error.details.email[0] })
        }
        require('react-native-toast-message').show({ type: 'error', text1: response.error?.message || 'Registration failed' })
      }
    } catch (error: any) {
      if (error.response?.data?.error?.details?.email) {
        setErrors({ email: error.response.data.error.details.email[0] })
      }
      require('react-native-toast-message').show({ type: 'error', text1: error.response?.data?.error?.message || 'Registration failed' })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSocialLogin = (provider: 'github' | 'google') => {
    const authUrl = `${require('../../constants/config').API_BASE_URL}/auth/social/${provider}/?next=/dashboard`
    require('expo-web-browser').openAuthSessionAsync(authUrl, 'codestream://auth/callback')
  }

  const passwordStrength = getPasswordStrength(formData.password)

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Link href="/" style={styles.logo}>
            <View style={styles.logoIcon}>
              <Text style={styles.logoText}>CS</Text>
            </View>
            <Text style={styles.logoTitle}>CodeStream</Text>
          </Link>
          <Text style={styles.title}>Create your account</Text>
          <Text style={styles.subtitle}>Start your 14-day free trial. No credit card required.</Text>
        </View>

        <Card style={styles.card}>
          <View style={styles.form}>
            <View style={styles.nameRow}>
              <Input
                label="First Name"
                name="firstName"
                value={formData.firstName}
                onChangeText={(text) => handleChange('firstName', text)}
                onBlur={() => handleBlur('firstName')}
                error={touched.firstName ? errors.firstName : undefined}
                placeholder="John"
                leftIcon={<User color="#64748b" size={20} />}
                disabled={isLoading}
              />
              <Input
                label="Last Name"
                name="lastName"
                value={formData.lastName}
                onChangeText={(text) => handleChange('lastName', text)}
                onBlur={() => handleBlur('lastName')}
                error={touched.lastName ? errors.lastName : undefined}
                placeholder="Doe"
                leftIcon={<User color="#64748b" size={20} />}
                disabled={isLoading}
              />
            </View>

            <Input
              label="Email"
              name="email"
              keyboardType="email-address"
              value={formData.email}
              onChangeText={(text) => handleChange('email', text)}
              onBlur={() => handleBlur('email')}
              error={touched.email ? errors.email : undefined}
              placeholder="you@example.com"
              leftIcon={<Mail color="#64748b" size={20} />}
              autoCapitalize="none"
              disabled={isLoading}
            />

            <View style={styles.passwordSection}>
              <View style={styles.passwordHeader}>
                <Text style={styles.passwordLabel}>Password</Text>
                <TouchableOpacity onPress={() => setShowRequirements(!showRequirements)}>
                  <Text style={styles.requirementsToggle}>{showRequirements ? 'Hide' : 'Show'} requirements</Text>
                </TouchableOpacity>
              </View>
              <Input
                name="password"
                secureTextEntry={!showPassword}
                value={formData.password}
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
              {showRequirements && (
                <View style={styles.requirementsContainer}>
                  {passwordRequirements.map((req, index) => {
                    const met = req.test(formData.password)
                    return (
                      <View key={index} style={styles.requirementRow}>
                        <View style={[styles.requirementIcon, met && styles.requirementIconMet]} />
                        <Text style={[styles.requirementText, met && styles.requirementTextMet]}>{req.label}</Text>
                      </View>
                    )
                  })}
                </View>
              )}
              {formData.password && (
                <View style={styles.strengthContainer}>
                  <View style={styles.strengthBar}>
                    {[1, 2, 3, 4, 5].map((level) => (
                      <View
                        key={level}
                        style={[styles.strengthSegment, level <= passwordStrength && styles.strengthSegmentFilled, level <= 2 && styles.strengthWeak, level === 3 && styles.strengthFair, level >= 4 && styles.strengthStrong]}
                      />
                    ))}
                  </View>
                  <Text style={styles.strengthText}>
                    Strength: {['Very Weak', 'Weak', 'Fair', 'Good', 'Strong'][passwordStrength - 1] || 'Very Weak'}
                  </Text>
                </View>
              )}
            </View>

            <Input
              label="Confirm Password"
              name="confirmPassword"
              secureTextEntry={!showConfirmPassword}
              value={formData.confirmPassword}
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

            <View style={styles.termsRow}>
              <TouchableOpacity onPress={() => setFormData({ ...formData, terms: !formData.terms })} style={styles.checkboxContainer}>
                <View style={[styles.checkbox, formData.terms && styles.checkboxChecked]}>
                  {formData.terms && <CheckCircle color="white" size={16} />}
                </View>
                <Text style={styles.checkboxLabel}>
                  I agree to the{' '}
                  <Text style={styles.linkText}>Terms of Service</Text>{' '}
                  and{' '}
                  <Text style={styles.linkText}>Privacy Policy</Text>
                </Text>
              </TouchableOpacity>
            </View>

            <Button style={styles.submitButton} onPress={handleSubmit} disabled={isLoading} loading={isLoading}>
              Create Account
            </Button>
          </View>
        </Card>

        {/* Divider */}
        <View style={styles.divider}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>Or continue with</Text>
          <View style={styles.dividerLine} />
        </View>

        {/* Social Buttons */}
        <View style={styles.socialButtons}>
          <Button variant="outline" style={styles.socialButton} onPress={() => handleSocialLogin('github')} disabled={isLoading}>
            <GitBranch color="#f8fafc" size={20} style={styles.socialIcon} />
            <Text style={styles.socialButtonText}>GitHub</Text>
          </Button>
          <Button variant="outline" style={styles.socialButton} onPress={() => handleSocialLogin('google')} disabled={isLoading}>
            <Globe color="#f8fafc" size={20} style={styles.socialIcon} />
            <Text style={styles.socialButtonText}>Google</Text>
          </Button>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => router.push('/auth/login')}>
            <Text style={styles.footerLink}>Sign in</Text>
          </TouchableOpacity>
        </View>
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
    paddingVertical: 24,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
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
  nameRow: {
    flexDirection: 'row',
    gap: 12,
  },
  passwordSection: {
    gap: 12,
  },
  passwordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  passwordLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#cbd5e1',
  },
  requirementsToggle: {
    fontSize: 13,
    color: '#3b82f6',
    fontWeight: '500',
  },
  requirementsContainer: {
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  requirementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  requirementIcon: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#64748b',
  },
  requirementIconMet: {
    backgroundColor: '#22c55e',
    borderColor: '#22c55e',
  },
  requirementText: {
    fontSize: 13,
    color: '#94a3b8',
  },
  requirementTextMet: {
    color: '#cbd5e1',
  },
  strengthContainer: {
    gap: 4,
  },
  strengthBar: {
    flexDirection: 'row',
    gap: 4,
    height: 6,
  },
  strengthSegment: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#334155',
  },
  strengthSegmentFilled: {
    // filled via style
  },
  strengthWeak: {
    backgroundColor: '#ef4444',
  },
  strengthFair: {
    backgroundColor: '#f59e0b',
  },
  strengthStrong: {
    backgroundColor: '#22c55e',
  },
  strengthText: {
    fontSize: 11,
    color: '#94a3b8',
    textAlign: 'center',
  },
  termsRow: {
    marginTop: 8,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#334155',
  },
  dividerText: {
    fontSize: 13,
    color: '#64748b',
  },
  socialButtons: {
    gap: 12,
  },
  socialButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    marginTop: 24,
  },
  footerText: {
    fontSize: 14,
    color: '#94a3b8',
  },
  footerLink: {
    fontSize: 14,
    color: '#3b82f6',
    fontWeight: '600',
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#475569',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1e293b',
  },
  checkboxChecked: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  checkboxLabel: {
    fontSize: 14,
    color: '#cbd5e1',
  },
  linkText: {
    color: '#3b82f6',
    fontWeight: '600',
  },
  submitButton: {
    marginTop: 8,
  },
  socialIcon: {
    // icon
  },
  socialButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
})