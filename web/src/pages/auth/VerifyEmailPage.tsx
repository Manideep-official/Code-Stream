'use client'

import { useState, useEffect, useRef } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, CheckCircle, Clock, RefreshCw } from 'lucide-react'

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const verifiedRef = useRef<string | null>(null)

  const [isLoading, setIsLoading] = useState(false)
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState('')
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (token && verifiedRef.current !== token) {
      verifiedRef.current = token
      verifyEmail(token)
    }
  }, [token])

  const verifyEmail = async (verificationToken: string) => {
    setIsLoading(true)
    setError('')
    try {
      const response = await api.post('/auth/verify_email/', { token: verificationToken })
      if (response.success) {
        setVerified(true)
        toast.success('Email verified successfully!')
      } else {
        setError(response.error?.message || 'Verification failed')
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } }
      setError(err.response?.data?.error?.message || 'Verification failed')
    } finally {
      setIsLoading(false)
    }
  }

  const resendVerification = async () => {
    setResending(true)
    try {
      await api.resendVerification()
      toast.success('If the email exists, a new verification link has been sent')
    } catch {
      toast.error('Failed to resend verification email')
    } finally {
      setResending(false)
    }
  }

  if (verified) {
    return (
      <div className="w-full max-w-md mx-auto text-center">
        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-success-500/20 flex items-center justify-center animate-pulse">
          <CheckCircle className="h-8 w-8 text-success-500" />
        </div>
        <h1 className="text-2xl font-bold text-text-primary mb-2">Email Verified!</h1>
        <p className="text-text-secondary mb-8">Your email has been successfully verified. Welcome to CodeStream!</p>
        <Button asChild size="lg">
          <Link to="/dashboard">Continue to Dashboard</Link>
        </Button>
      </div>
    )
  }

  if (isLoading && !error) {
    return (
      <div className="w-full max-w-md mx-auto text-center">
        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-primary-500/20 flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-500 border-t-transparent" />
        </div>
        <h1 className="text-2xl font-bold text-text-primary mb-2">Verifying your email...</h1>
        <p className="text-text-secondary">Please wait while we verify your account</p>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="text-center mb-8">
        <Link to="/" className="inline-flex items-center gap-2 text-2xl font-bold text-text-primary mb-6">
          <svg className="h-10 w-10 text-primary-500" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="currentColor" />
            <path d="M8 16L14 22L24 10" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>CodeStream</span>
        </Link>
        <h1 className="text-2xl font-bold text-text-primary">Verify your email</h1>
        <p className="text-text-secondary mt-2">We've sent a verification link to your email address</p>
      </div>

      <Card className="w-full">
        {error && (
          <div className="mb-6 p-4 bg-error-500/10 border border-error-500/30 rounded-lg text-error-500 text-sm">
            <p>{error}</p>
            <p className="mt-2">The verification link may have expired or already been used.</p>
          </div>
        )}

        {!error && !verified && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-4 bg-bg-tertiary rounded-lg">
              <Mail className="h-6 w-6 text-primary-500" aria-hidden="true" />
              <div>
                <p className="font-medium text-text-primary">Check your inbox</p>
                <p className="text-sm text-text-muted">We sent a verification link to your email. Click the link to verify your account.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-4 bg-bg-tertiary rounded-lg">
              <Clock className="h-6 w-6 text-warning-500" aria-hidden="true" />
              <div>
                <p className="font-medium text-text-primary">Link expires in 24 hours</p>
                <p className="text-sm text-text-muted">The verification link will expire after 24 hours for security.</p>
              </div>
            </div>

            <Button variant="outline" className="w-full" onClick={() => token && verifyEmail(token)} disabled={isLoading}>
              <RefreshCw className="h-4 w-4 mr-2" aria-hidden="true" />
              Try Verification Again
            </Button>

            <Button variant="ghost" className="w-full" onClick={resendVerification} disabled={resending}>
              {resending ? 'Sending...' : 'Resend Verification Email'}
            </Button>
          </div>
        )}

        <div className="mt-6 pt-6 border-t border-border-primary">
          <p className="text-center text-sm text-text-muted">
            Didn't create an account?{' '}
            <Link to="/register" className="text-primary-500 hover:text-primary-400">
              Sign up
            </Link>
          </p>
        </div>
      </Card>
    </div>
  )
}