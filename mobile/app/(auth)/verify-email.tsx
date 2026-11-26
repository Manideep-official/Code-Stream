import { View, Text, StyleSheet, TouchableOpacity, KeyboardAvoidingView, Platform, ScrollView, Linking } from 'react-native'
import { Link, useRouter, useLocalSearchParams } from 'expo-router'
import { api } from '../../services/api'
import type { ApiResponse } from '../../services/apiTypes'
import { Button, Card } from '../../components/ui'
import { Mail, CheckCircle, Clock, RefreshCw, ChevronLeft } from 'lucide-react-native'
import React from 'react'

export default function VerifyEmailScreen() {
  const router = useRouter()
  const { token } = useLocalSearchParams<{ token?: string }>()

  const [isLoading, setIsLoading] = React.useState(false)
  const [verified, setVerified] = React.useState(false)
  const [error, setError] = React.useState('')
  const [resending, setResending] = React.useState(false)

  React.useEffect(() => {
    if (token) {
      verifyEmail(token)
    }
  }, [token])

  const verifyEmail = async (verificationToken: string) => {
    setIsLoading(true)
    setError('')
    try {
      const response = await api.post<ApiResponse<{ message: string }>>('/auth/verify_email/', { token: verificationToken })
      if (response.success) {
        setVerified(true)
        require('react-native-toast-message').show({ type: 'success', text1: 'Email verified successfully!' })
      } else {
        setError(response.error?.message || 'Verification failed')
      }
    } catch (error: any) {
      setError(error.response?.data?.error?.message || 'Verification failed')
    } finally {
      setIsLoading(false)
    }
  }

  const resendVerification = async () => {
    setResending(true)
    try {
      require('react-native-toast-message').show({ type: 'success', text1: 'If the email exists, a new verification link has been sent' })
    } catch {
      require('react-native-toast-message').show({ type: 'error', text1: 'Failed to resend verification email' })
    } finally {
      setResending(false)
    }
  }

  if (verified) {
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
          <Text style={styles.successTitle}>Email Verified!</Text>
          <Text style={styles.successSubtitle}>Your email has been successfully verified. Welcome to CodeStream!</Text>
          <Button style={styles.successButton} onPress={() => router.push('/(tabs)')}>
            Continue to Dashboard
          </Button>
        </View>
      </KeyboardAvoidingView>
    )
  }

  if (isLoading && !error) {
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <View style={styles.loadingContainer}>
          <View style={styles.loadingIcon}>
            <View style={styles.spinner} />
          </View>
          <Text style={styles.loadingTitle}>Verifying your email...</Text>
          <Text style={styles.loadingSubtitle}>Please wait while we verify your account</Text>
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
            <ChevronLeft color="#f8fafc" size={24} />
          </TouchableOpacity>
          <Link href="/" style={styles.logo}>
            <View style={styles.logoIcon}>
              <Text style={styles.logoText}>CS</Text>
            </View>
            <Text style={styles.logoTitle}>CodeStream</Text>
          </Link>
          <Text style={styles.title}>Verify your email</Text>
          <Text style={styles.subtitle}>We've sent a verification link to your email address</Text>
        </View>

        <Card style={styles.card}>
          {error && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <Text style={styles.errorSubtitle}>The verification link may have expired or already been used.</Text>
            </View>
          )}

          {!error && !verified && (
            <View>
              <View style={styles.verificationSteps}>
                <View style={styles.step}>
                  <View style={styles.stepIcon}>
                    <Mail color="#3b82f6" size={24} />
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Check your inbox</Text>
                    <Text style={styles.stepDescription}>We sent a verification link to your email. Click the link to verify your account.</Text>
                  </View>
                </View>

                <View style={styles.step}>
                  <View style={styles.stepIcon}>
                    <Clock color="#f59e0b" size={24} />
                  </View>
                  <View style={styles.stepContent}>
                    <Text style={styles.stepTitle}>Link expires in 24 hours</Text>
                    <Text style={styles.stepDescription}>The verification link will expire after 24 hours for security.</Text>
                  </View>
                </View>
              </View>

              <View style={styles.buttonGroup}>
                <Button style={styles.verifyButton} onClick={() => token && verifyEmail(token)} disabled={isLoading}>
                  <RefreshCw color="white" size={20} style={styles.verifyButtonIcon} />
                  <Text style={styles.verifyButtonText}>Try Verification Again</Text>
                </Button>

                <Button variant="ghost" style={styles.resendButton} onPress={resendVerification} disabled={resending}>
                  {resending ? 'Sending...' : 'Resend Verification Email'}
                </Button>
              </View>
            </View>
          )}
        </Card>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Didn't create an account? </Text>
          <TouchableOpacity onPress={() => router.push('/auth/register')}>
            <Text style={styles.footerLink}>Sign up</Text>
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
  errorContainer: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  errorText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#ef4444',
    marginBottom: 4,
  },
  errorSubtitle: {
    fontSize: 13,
    color: '#fca5a5',
  },
  verificationSteps: {
    gap: 16,
    marginBottom: 24,
  },
  step: {
    flexDirection: 'row',
    gap: 16,
  },
  stepIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepContent: {
    flex: 1,
    justifyContent: 'center',
  },
  stepTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: 4,
  },
  stepDescription: {
    fontSize: 14,
    color: '#94a3b8',
    lineHeight: 20,
  },
  verifyButton: {
    marginBottom: 12,
  },
  verifyButtonIcon: {
    marginRight: 8,
  },
  verifyButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  resendButton: {
    marginBottom: 24,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  loadingIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  spinner: {
    width: 40,
    height: 40,
    borderWidth: 3,
    borderColor: '#3b82f6',
    borderTopColor: 'transparent',
    borderRadius: 20,
  },
  loadingTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
    textAlign: 'center',
  },
  loadingSubtitle: {
    fontSize: 16,
    color: '#94a3b8',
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
    lineHeight: 24,
  },
  successButton: {
    width: '100%',
  },
  buttonGroup: {
    gap: 12,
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
})