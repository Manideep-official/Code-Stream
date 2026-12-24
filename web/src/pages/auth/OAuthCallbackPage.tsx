'use client'

import { useEffect, useRef, useState } from 'react'
import { useSearchParams, useNavigate } from 'react-router-dom'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { safeRedirectPath } from '../../lib/utils'
import { Loader2, CheckCircle, AlertCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'

export function OAuthCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { login } = useAuthStore()
  const handledRef = useRef(false)

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (handledRef.current) return
    handledRef.current = true

    const handleCallback = async () => {
      const code = searchParams.get('code')
      const error = searchParams.get('error')
      const state = searchParams.get('state')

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
        // Exchange code for tokens via backend (persists both access & refresh tokens)
        const response = await api.completeSocialLogin({
          provider: searchParams.get('provider') || 'github',
          code,
          state: state || undefined,
        })

        if (response.success && response.data) {
          login(response.data.user, response.data.access)
          setStatus('success')
          toast.success(`Welcome${response.data.user.first_name ? `, ${response.data.user.first_name}` : ''}!`)

          // Redirect safely after short delay
          setTimeout(() => {
            const redirectTo = safeRedirectPath(searchParams.get('next'), '/dashboard')
            navigate(redirectTo, { replace: true })
          }, 1500)
        } else {
          setStatus('error')
          setErrorMessage(response.error?.message || 'Authentication failed')
        }
      } catch (err: unknown) {
        const error = err as { response?: { data?: { error?: { message?: string } } } }
        setStatus('error')
        setErrorMessage(error.response?.data?.error?.message || 'Failed to complete authentication')
      }
    }

    handleCallback()
  }, [searchParams, login, navigate])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-primary px-4">
        <Card className="text-center p-12 max-w-md w-full mx-4">
          <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-primary-500/20 flex items-center justify-center">
            <Loader2 className="h-8 w-8 text-primary-500 animate-spin" />
          </div>
          <h2 className="text-2xl font-bold text-text-primary mb-2">Completing Sign In</h2>
          <p className="text-text-secondary">Please wait while we authenticate you...</p>
        </Card>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-primary px-4">
        <Card className="text-center p-12 max-w-md w-full mx-4">
          <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-error-500/20 flex items-center justify-center">
            <AlertCircle className="h-8 w-8 text-error-500" />
          </div>
          <h2 className="text-2xl font-bold text-text-primary mb-2">Authentication Failed</h2>
          <p className="text-text-secondary mb-6">{errorMessage}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button variant="outline" onClick={() => window.location.href = '/login'}>
              Try Again
            </Button>
            <Button asChild>
              <Link to="/register">Create Account</Link>
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-primary px-4">
      <Card className="text-center p-12 max-w-md w-full mx-4">
        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-success-500/20 flex items-center justify-center animate-pulse">
          <CheckCircle className="h-8 w-8 text-success-500" />
        </div>
        <h2 className="text-2xl font-bold text-text-primary mb-2">Welcome Back!</h2>
        <p className="text-text-secondary mb-6">Redirecting you to your dashboard...</p>
        <div className="w-16 h-16 mx-auto rounded-full bg-primary-500/20 flex items-center justify-center">
          <Loader2 className="h-8 w-8 text-primary-500 animate-spin" />
        </div>
      </Card>
    </div>
  )
}