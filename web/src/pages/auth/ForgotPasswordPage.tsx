'use client'

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, ArrowLeft, CheckCircle } from 'lucide-react'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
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
      const response = await api.post('/auth/request_password_reset/', { email })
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
          <Button variant="ghost" onClick={() => setSubmitted(false)}>
            Resend Email
          </Button>
        </div>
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