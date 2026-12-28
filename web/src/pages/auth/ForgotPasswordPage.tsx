'use client'

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, CheckCircle } from 'lucide-react'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const sendResetRequest = async () => {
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
      const response = await api.post('/auth/request_password_reset/', { email: email.trim() })
      if (response.success) {
        setSubmitted(true)
        toast.success('If the email exists, a password reset link has been sent')
      } else {
        setError(response.error?.message || 'Failed to send reset email')
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } }
      setError(err.response?.data?.error?.message || 'Failed to send reset email')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await sendResetRequest()
  }

  if (submitted) {
    return (
      <div className="w-full max-w-md mx-auto text-center">
        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-success-500/20 flex items-center justify-center">
          <CheckCircle className="h-8 w-8 text-success-500" />
        </div>
        <h1 className="text-2xl font-bold text-text-primary mb-2">Check your email</h1>
        <p className="text-text-secondary mb-8">
          If an account exists for <strong>{email}</strong>, you'll receive a password reset link shortly.
        </p>
        <div className="space-y-3">
          <Button variant="outline" asChild>
            <Link to="/login">Back to Sign In</Link>
          </Button>
          <Button variant="ghost" onClick={sendResetRequest} isLoading={isLoading}>
            Resend Email
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="text-center mb-8">
        <Link to="/" className="inline-flex items-center justify-center mb-6" aria-label="MadhuTechSkill Home">
          <BrandLogo size="lg" />
        </Link>
        <h1 className="text-2xl font-bold text-text-primary">Forgot password?</h1>
        <p className="text-text-secondary mt-2">Enter your email and we'll send you a reset link</p>
      </div>

      <Card className="w-full">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={error}
              placeholder="you@example.com"
              autoComplete="email"
              leftIcon={<Mail className="h-5 w-5" aria-hidden="true" />}
              disabled={isLoading}
            />
          </div>

          <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
            Send Reset Link
          </Button>

          <p className="text-center text-sm text-text-muted">
            Remember your password?{' '}
            <Link to="/login" className="text-primary-500 hover:text-primary-400 font-medium">
              Sign in
            </Link>
          </p>
        </form>
      </Card>
    </div>
  )
}