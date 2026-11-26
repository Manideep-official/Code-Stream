import { View, Text, StyleSheet, ActivityIndicator, Linking } from 'react-native'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { Button, Card } from '../../components/ui'
import { CheckCircle, AlertCircle, Loader2 } from 'lucide-react-native'
import React from 'react'

export default function OAuthCallbackScreen() {
  const router = useRouter()
  const { code, error, state, provider } = useLocalSearchParams<{
    code?: string
    error?: string
    state?: string
    provider?: string
  }>()
  const { login } = useAuthStore()

  const [status, setStatus] = React.useState<'loading' | 'success' | 'error'>('loading')
  const [errorMessage, setErrorMessage] = React.useState('')

  React.useEffect(() => {
    const handleCallback = async () => {
      if (error) {
        setStatus('error')
        setErrorMessage(error === 'access_denied'
          ? 'You denied the authorization request.'
          : `Authentication failed: ${error}`)
        return
      }

      if (!code) {
        setStatus('error')
        setErrorMessage('No authorization code received.')
        return
      }

      try {
        const response = await api.completeSocialLogin({
          provider: provider || 'github',
          code,
          state,
        })

        if (response.success && response.data) {
          login(response.data.user, response.data.access, response.data.refresh)
          setStatus('success')
          require('react-native-toast-message').show({ type: 'success', text1: `Welcome${response.data.user.first_name ? `, ${response.data.user.first_name}` : ''}!` })

          setTimeout(() => {
            const redirectTo = state || '/(tabs)'
            router.replace(redirectTo as any)
          }, 1500)
        } else {
          setStatus('error')
          setErrorMessage(response.error?.message || 'Authentication failed')
        }
      } catch (err: any) {
        setStatus('error')
        setErrorMessage(err.response?.data?.error?.message || 'Failed to complete authentication')
      }
    }

    handleCallback()
  }, [code, error, state, provider, login, router])

  if (status === 'loading') {
    return (
      <View style={styles.container}>
        <View style={styles.loadingCard}>
          <ActivityIndicator size="large" color="#3b82f6" style={styles.spinner} />
          <Text style={styles.loadingTitle}>Completing Sign In</Text>
          <Text style={styles.loadingSubtitle}>Please wait while we authenticate you...</Text>
        </View>
      </View>
    )
  }

  if (status === 'error') {
    return (
      <View style={styles.container}>
        <View style={styles.errorCard}>
          <View style={styles.errorIcon}>
            <AlertCircle color="#ef4444" size={48} />
          </View>
          <Text style={styles.errorTitle}>Authentication Failed</Text>
          <Text style={styles.errorMessage}>{errorMessage}</Text>
          <View style={styles.errorActions}>
            <Button variant="outline" onPress={() => router.push('/auth/login')}>
              Try Again
            </Button>
            <Button onPress={() => router.push('/auth/register')}>
              Create Account
            </Button>
          </View>
        </View>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.successCard}>
        <View style={styles.successIcon}>
          <CheckCircle color="#22c55e" size={48} />
        </View>
        <Text style={styles.successTitle}>Welcome Back!</Text>
        <Text style={styles.successSubtitle}>Redirecting you to your dashboard...</Text>
        <ActivityIndicator size="large" color="#3b82f6" style={styles.spinner} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  loadingCard: {
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#1e293b',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    width: '100%',
    maxWidth: 320,
  },
  errorCard: {
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#1e293b',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    width: '100%',
    maxWidth: 320,
  },
  successCard: {
    alignItems: 'center',
    padding: 40,
    backgroundColor: '#1e293b',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#334155',
    width: '100%',
    maxWidth: 320,
  },
  spinner: {
    marginTop: 24,
  },
  loadingTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
    marginTop: 20,
    marginBottom: 8,
  },
  loadingSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
  },
  errorIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 8,
  },
  errorMessage: {
    fontSize: 14,
    color: '#fca5a5',
    textAlign: 'center',
    marginBottom: 24,
  },
  successSubtitle: {
    fontSize: 14,
    color: '#94a3b8',
    textAlign: 'center',
  },
  errorActions: {
    flexDirection: 'column',
    gap: 12,
    width: '100%',
  },
})