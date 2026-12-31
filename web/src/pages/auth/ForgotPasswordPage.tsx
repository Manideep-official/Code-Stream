'use client'

import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { Input } from '../../components/ui/Input'
import { OtpInput } from '../../components/ui/OtpInput'
import { Card } from '../../components/ui/Card'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, ArrowLeft, Clock } from 'lucide-react'

const RESEND_COOLDOWN_SECONDS = 60

export function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [step, setStep] = useState<'email' | 'otp'>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  const sendOtpCode = async (isResend = false) => {
    setError('')
    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail) {
      setError('Email is required')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Invalid email format')
      return
    }

    if (isResend) setResending(true)
    else setIsLoading(true)

    try {
      const response = await api.sendOtp(normalizedEmail, 'password_reset')
      if (response.success) {
        setStep('otp')
        setOtp('')
        setCooldown(response.data?.cooldown_seconds || RESEND_COOLDOWN_SECONDS)
        toast.success('If an account exists, a 6-digit reset code has been sent')
      } else {
        setError(response.error?.message || 'Failed to send reset code')
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string; retry_after?: number } } } }
      const message = apiErr.response?.data?.error?.message || 'Failed to send reset code'
      const retryAfter = apiErr.response?.data?.error?.retry_after
      if (retryAfter && retryAfter <= 120) {
        setCooldown(retryAfter)
      }
      setError(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
      setResending(false)
    }
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await sendOtpCode(false)
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (otp.length !== 6) {
      setError('Please enter all 6 digits of your reset code')
      return
    }

    setIsLoading(true)
    try {
      const response = await api.verifyOtp(email.trim().toLowerCase(), otp, 'password_reset')
      const resetToken = response.data?.reset_token
      if (response.success && resetToken) {
        toast.success('Code verified! Choose a new password.')
        navigate(`/reset-password?token=${encodeURIComponent(resetToken)}`, { replace: true })
      } else {
        setError(response.error?.message || 'Invalid reset code')
      }
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { error?: { message?: string } } } }
      setError(apiErr.response?.data?.error?.message || 'Invalid or expired reset code')
      setOtp('')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="text-center mb-8">
        <Link to="/" className="inline-flex items-center justify-center mb-6" aria-label="MadhuTechSkills Home">
          <BrandLogo size="lg" />
        </Link>
        <h1 className="text-2xl font-bold text-text-primary">
          {step === 'email' ? 'Forgot password?' : 'Enter reset code'}
        </h1>
        <p className="text-text-secondary mt-2">
          {step === 'email' ? (
            'Enter your email and we’ll send you a 6-digit verification code'
          ) : (
            <>
              We sent a 6-digit code to <strong className="text-text-primary">{email.trim().toLowerCase()}</strong>
            </>
          )}
        </p>
      </div>

      <Card className="w-full">
        {step === 'email' ? (
          <form onSubmit={handleEmailSubmit} className="space-y-6" noValidate>
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) setError('')
              }}
              error={error}
              placeholder="you@example.com"
              autoComplete="email"
              leftIcon={<Mail className="h-5 w-5" aria-hidden="true" />}
              disabled={isLoading}
            />

            <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
              Send 6-Digit Code
            </Button>

            <p className="text-center text-sm text-text-muted">
              Remember your password?{' '}
              <Link to="/login" className="text-primary-500 hover:text-primary-400 font-medium">
                Sign in
              </Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-6" noValidate>
            <div>
              <p className="text-sm font-medium text-text-secondary text-center mb-3">
                6-Digit Reset Code
              </p>
              <OtpInput
                value={otp}
                onChange={(val) => {
                  setOtp(val)
                  if (error) setError('')
                }}
                error={error}
                disabled={isLoading}
                autoFocus
              />
            </div>

            <Button type="submit" className="w-full" size="lg" isLoading={isLoading} disabled={otp.length !== 6}>
              Verify &amp; Continue
            </Button>

            <div className="flex items-center gap-2.5 px-3.5 py-2.5 bg-bg-tertiary rounded-lg text-xs text-text-muted">
              <Clock className="h-4 w-4 text-warning-500 shrink-0" aria-hidden="true" />
              <span>Code expires in 10 minutes. Check your spam folder if needed.</span>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => sendOtpCode(true)}
                isLoading={resending}
                disabled={cooldown > 0}
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend 6-digit code'}
              </Button>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  setStep('email')
                  setOtp('')
                  setError('')
                }}
                disabled={isLoading}
              >
                <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
                Change Email
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  )
}
