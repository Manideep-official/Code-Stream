import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { api } from '../../services/api'
import type { ApiResponse } from '../../services/apiTypes'
import { Button, Input, Card } from '../../components/ui'
import { Mail, ArrowLeft, CheckCircle } from 'lucide-react-native'
import React from 'react'

export default function ForgotPasswordScreen() {
  const router = useRouter()
  const [email, setEmail] = React.useState('')
  const [isLoading, setIsLoading] = React.useState(false)
  const [submitted, setSubmitted] = React.useState(false)
  const [error, setError] = React.useState('')

  const handleSubmit = async () => {
    setError('')

    if (!email) {
      setError('Email is required')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Invalid email format')
      return
    }

    setIsLoading(true)
    try {
      const response = await api.post<ApiResponse<{ message: string }>>('/auth/request_password_reset/', { email })
      if (response.success) {
        setSubmitted(true)
        require('react-native-toast-message').show({ type: 'success', text1: 'If the email exists, a password reset link has been sent' })
      } else {
        setError(response.error?.message || 'Failed to send reset email')
      }
    } catch (error: any) {
      setError(error.response?.data?.error?.message || 'Failed to send reset email')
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
          <Text style={styles.successTitle}>Email Sent!</Text>
          <Text style={styles.successSubtitle}>
            If an account exists for <Text style={styles.emailHighlight}>{email}</Text>, you'll receive a password reset link shortly.
          </Text>
          <View style={styles.successActions}>
            <Button variant="outline" onPress={() => router.push('/auth/login')}>
              Back to Sign In
            </Button>
            <Button variant="ghost" onPress={() => setSubmitted(false)}>
              Resend Email
            </Button>
          </View>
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
          <TouchableOpacity onPress={() => router.push('/auth/login')} style={styles.backButton}>
            <ArrowLeft color="#f8fafc" size={24} />
          </TouchableOpacity>
          <Link href="/" style={styles.logo}>
            <View style={styles.logoIcon}>
              <Text style={styles.logoText}>CS</Text>
            </View>
            <Text style={styles.logoTitle}>CodeStream</Text>
          </Link>
          <Text style={styles.title}>Forgot password?</Text>
          <Text style={styles.subtitle}>Enter your email and we'll send you a reset link</Text>
        </View>

        <Card style={styles.card}>
          <View style={styles.form}>
            <Input
              label="Email"
              type="email"
              value={email}
              onChangeText={setEmail}
              error={error}
              placeholder="you@example.com"
              leftIcon={<Mail color="#64748b" size={20} />}
              disabled={isLoading}
            />

            <Button style={styles.submitButton} onPress={handleSubmit} disabled={isLoading} loading={isLoading}>
              Send Reset Link
            </Button>

            <View style={styles.footer}>
              <Text style={styles.footerText}>Remember your password? </Text>
              <TouchableOpacity onPress={() => router.push('/auth/login')}>
                <Text style={styles.footerLink}>Sign in</Text>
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
    marginBottom: 12,
    textAlign: 'center',
  },
  successSubtitle: {
    fontSize: 16,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 24,
  },
  emailHighlight: {
    fontWeight: '600',
    color: '#f8fafc',
  },
  successActions: {
    flexDirection: 'column',
    gap: 12,
    width: '100%',
  },
  successButton: {
    width: '100%',
    marginTop: 8,
  },
})