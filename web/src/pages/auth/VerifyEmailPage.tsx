'use client'

import { useState, useEffect, useRef } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { Card } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { OtpInput } from '../../components/ui/OtpInput'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, CheckCircle, Clock, RefreshCw } from 'lucide-react'

const RESEND_COOLDOWN_SECONDS = 60

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const emailParam = searchParams.get('email') || ''
  const verifiedRef = useRef<string | null>(null)

  const { user, updateUser, isAuthenticated } = useAuthStore()
  const [email, setEmail] = useState(emailParam || user?.email || '')
  const [otp, setOtp] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false)
  const [verified, setVerified] = useState(false)
  const [error, setError] = useState('')
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(emailParam ? RESEND_COOLDOWN_SECONDS : 0)

  useEffect(() => {
    if (!email && (emailParam || user?.email)) {
      setEmail(emailParam || user?.email || '')
    }
  }, [emailParam, user?.email, email])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  useEffect(() => {
    if (token && verifiedRef.current !== token) {
      verifiedRef.current = token
      verifyEmailToken(token)
    }
  }, [token])

  const verifyEmailToken = async (verificationToken: string) => {
    setIsLoading(true)
    setError('')
    try {
      const response = await api.post('/auth/verify_email/', { token: verificationToken })
      if (response.success) {
        if (isAuthenticated) {
          updateUser({ is_email_verified: true })
        }
        setVerified(true)
        toast.success('Email verified successfully!')
      } else {
        setError(response.error?.message || 'Verification failed')
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string } } } }
      setError(apiErr.response?.data?.error?.message || 'Verification failed')
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    const targetEmail = email.trim().toLowerCase()
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setError('Please enter a valid email address')
      return
    }
    if (otp.length !== 6) {
      setError('Please enter all 6 digits of your verification code')
      return
    }

    setIsVerifyingOtp(true)
    setError('')
    try {
      const response = await api.verifyOtp(targetEmail, otp, 'verify_email')
      if (response.success) {
        if (isAuthenticated && response.data?.user) {
          updateUser(response.data.user)
        } else if (isAuthenticated) {
          updateUser({ is_email_verified: true })
        }
        setVerified(true)
        toast.success('Email verified successfully!')
      } else {
        setError(response.error?.message || 'Invalid verification code')
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string } } } }
      setError(apiErr.response?.data?.error?.message || 'Invalid or expired verification code')
      setOtp('')
    } finally {
      setIsVerifyingOtp(false)
    }
  }

  const handleResendOtp = async () => {
    const targetEmail = email.trim().toLowerCase()
    if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      toast.error('Please enter a valid email address to receive a code')
      return
    }
    if (cooldown > 0) return

    setResending(true)
    setError('')
    try {
      const response = await api.sendOtp(targetEmail, 'verify_email')
      if (response.data?.already_verified) {
        if (isAuthenticated) updateUser({ is_email_verified: true })
        setVerified(true)
        toast.success('Your email address is already verified!')
        return
      }
      setCooldown(response.data?.cooldown_seconds || RESEND_COOLDOWN_SECONDS)
      setOtp('')
      toast.success('If the account exists, a 6-digit verification code has been sent')
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string; retry_after?: number } } } }
      const message = apiErr.response?.data?.error?.message || 'Failed to resend verification code'
      const retryAfter = apiErr.response?.data?.error?.retry_after
      if (retryAfter && retryAfter <= 120) {
        setCooldown(retryAfter)
      }
      toast.error(message)
    } finally {
      setResending(false)
    }
  }

  if (verified) {
    return (
      <div className="w-full max-w-md mx-auto text-center">
        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-success-500/20 flex items-center justify-center">
          <CheckCircle className="h-8 w-8 text-success-500" />
        </div>
        <h1 className="text-2xl font-bold text-text-primary mb-2">Email Verified!</h1>
        <p className="text-text-secondary mb-8">Your email has been successfully verified. Welcome to MadhuTechSkill!</p>
        <Button asChild size="lg">
          <Link to={isAuthenticated ? '/dashboard' : '/login'}>
            {isAuthenticated ? 'Continue to Dashboard' : 'Sign In'}
          </Link>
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
        <Link to="/" className="inline-flex items-center justify-center mb-6" aria-label="MadhuTechSkill Home">
          <BrandLogo size="lg" />
        </Link>
        <h1 className="text-2xl font-bold text-text-primary">Verify your email</h1>
        <p className="text-text-secondary mt-2">
          Enter the 6-digit code sent to{' '}
          {email ? <strong className="text-text-primary">{email}</strong> : 'your email address'}
        </p>
      </div>

      <Card className="w-full">
        <form onSubmit={handleVerifyOtp} className="space-y-6" noValidate>
          {!emailParam && !user?.email && (
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              leftIcon={<Mail className="h-5 w-5" aria-hidden="true" />}
              disabled={isVerifyingOtp || resending}
            />
          )}

          <div>
            <p className="text-sm font-medium text-text-secondary text-center mb-3">
              6-Digit Verification Code
            </p>
            <OtpInput
              value={otp}
              onChange={(val) => {
                setOtp(val)
                if (error) setError('')
              }}
              error={error}
              disabled={isVerifyingOtp}
              autoFocus
            />
          </div>

          <Button type="submit" className="w-full" size="lg" isLoading={isVerifyingOtp} disabled={otp.length !== 6}>
            Verify Email
          </Button>
        </form>

        <div className="mt-5 space-y-3">
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-bg-tertiary rounded-lg text-xs text-text-muted">
            <Clock className="h-4 w-4 text-warning-500 shrink-0" aria-hidden="true" />
            <span>Code expires in 10 minutes. Check your spam folder if you don&apos;t see it.</span>
          </div>

          {token && error && (
            <Button variant="outline" className="w-full" onClick={() => verifyEmailToken(token)} disabled={isLoading}>
              <RefreshCw className="h-4 w-4 mr-2" aria-hidden="true" />
              Try Verification Link Again
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={handleResendOtp}
            isLoading={resending}
            disabled={cooldown > 0}
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend 6-digit code'}
          </Button>
        </div>

        <div className="mt-6 pt-6 border-t border-border-primary">
          <p className="text-center text-sm text-text-muted">
            {isAuthenticated ? (
              <Link to="/dashboard" className="text-primary-500 hover:text-primary-400 font-medium">
                Skip for now &rarr; Dashboard
              </Link>
            ) : (
              <>
                Already verified?{' '}
                <Link to="/login" className="text-primary-500 hover:text-primary-400 font-medium">
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      </Card>
    </div>
  )
}
