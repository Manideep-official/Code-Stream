import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Switch } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { Button, Input, Card } from '../../components/ui'
import { Mail, Lock, Eye, EyeOff, GitBranch, Globe, CheckCircle } from 'lucide-react-native'
import React from 'react'

export default function LoginScreen() {
  const router = useRouter()
  const { login } = useAuthStore()

  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [rememberMe, setRememberMe] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    if (!email) newErrors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = 'Invalid email format'
    if (!password) newErrors.password = 'Password is required'
    else if (password.length < 8) newErrors.password = 'Password must be at least 8 characters'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async () => {
    if (!validateForm()) return

    setIsLoading(true)
    try {
      const response = await api.login(email, password)
      if (response.success && response.data) {
        login(response.data.user, response.data.access, response.data.refresh)
        require('react-native-toast-message').show({ type: 'success', text1: 'Welcome back!' })
        router.replace('/(tabs)')
      } else {
        require('react-native-toast-message').show({ type: 'error', text1: response.error?.message || 'Login failed' })
      }
    } catch (error: any) {
      require('react-native-toast-message').show({ type: 'error', text1: error.response?.data?.error?.message || 'Login failed' })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSocialLogin = (provider: 'github' | 'google') => {
    const authUrl = `${require('../../constants/config').API_BASE_URL}/auth/social/${provider}/?next=/dashboard`
    require('expo-web-browser').openAuthSessionAsync(authUrl, 'codestream://auth/callback')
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
          <Link href="/" style={styles.logo}>
            <View style={styles.logoIcon}>
              <Text style={styles.logoText}>CS</Text>
            </View>
            <Text style={styles.logoTitle}>CodeStream</Text>
          </Link>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.subtitle}>Sign in to continue your learning journey</Text>
        </View>

        <Card style={styles.card}>
          <View style={styles.form}>
            <Input
              label="Email"
              type="email"
              value={email}
              onChangeText={setEmail}
              error={errors.email}
              placeholder="you@example.com"
              leftIcon={<Mail color="#64748b" size={20} />}
              autoCapitalize="none"
              autoComplete="email"
              disabled={isLoading}
            />

            <View style={styles.passwordContainer}>
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChangeText={setPassword}
                error={errors.password}
                placeholder="••••••••"
                leftIcon={<Lock color="#64748b" size={20} />}
                rightIcon={
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                    {showPassword ? <EyeOff color="#64748b" size={20} /> : <Eye color="#64748b" size={20} />}
                  </TouchableOpacity>
                }
                autoComplete="current-password"
                disabled={isLoading}
              />
              <TouchableOpacity onPress={() => router.push('/auth/forgot-password')} style={styles.forgotPassword}>
                <Text style={styles.forgotPasswordText}>Forgot password?</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.rememberMe}>
              <TouchableOpacity onPress={() => setRememberMe(!rememberMe)} style={styles.checkboxContainer}>
                <View style={[styles.checkbox, rememberMe && styles.checkboxChecked]}>
                  {rememberMe && <CheckCircle color="white" size={16} />}
                </View>
                <Text style={styles.checkboxLabel}>Remember me</Text>
              </TouchableOpacity>
            </View>

            <Button style={styles.submitButton} onPress={handleSubmit} disabled={isLoading} loading={isLoading}>
              Sign In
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
          <Text style={styles.footerText}>Don't have an account? </Text>
          <TouchableOpacity onPress={() => router.push('/auth/register')}>
            <Text style={styles.footerLink}>Create one</Text>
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
    paddingVertical: 40,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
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
  passwordContainer: {
    gap: 8,
  },
  forgotPassword: {
    alignSelf: 'flex-end',
  },
  forgotPasswordText: {
    fontSize: 14,
    color: '#3b82f6',
    fontWeight: '500',
  },
  rememberMe: {
    flexDirection: 'row',
    alignItems: 'center',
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
  submitButton: {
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
  socialIcon: {
    // icon
  },
  socialButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    marginTop: 32,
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
})