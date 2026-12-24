'use client'

import { useState } from 'react'
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { safeRedirectPath } from '../../lib/utils'
import toast from 'react-hot-toast'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { Github, Chrome } from '../../components/ui/Icons'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const stateCallback = (location.state as { callbackUrl?: string } | null)?.callbackUrl
  const callbackUrl = safeRedirectPath(searchParams.get('callbackUrl') || stateCallback, '/dashboard')
  const { login } = useAuthStore()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    if (!email) newErrors.email = 'Email is required'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = 'Invalid email format'
    if (!password) newErrors.password = 'Password is required'
    else if (password.length < 8) newErrors.password = 'Password must be at least 8 characters'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return

    setIsLoading(true)
    try {
      const response = await api.login(email.trim().toLowerCase(), password)
      const userData = response.data?.user || response.user
      const token = response.data?.access || response.access
      if (userData && token) {
        login(userData, token)
        toast.success('Welcome back!')
        navigate(callbackUrl, { replace: true })
      } else {
        toast.error('Login failed')
      }
    } catch (error: unknown) {
      const err = error as {
        response?: {
          data?: {
            detail?: string
            error?: { message?: string }
            non_field_errors?: string[]
          }
        }
      }
      const message =
        err.response?.data?.detail ||
        err.response?.data?.error?.message ||
        err.response?.data?.non_field_errors?.[0] ||
        'Invalid email or password. Please try again.'
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSocialLogin = (provider: 'github' | 'google') => {
    // Redirect to backend OAuth endpoint with sanitized internal next path
    window.location.href = `${import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'}/auth/social/${provider}/?next=${encodeURIComponent(callbackUrl)}`
  }

  return (
    <div className="w-full">
      <div className="text-center mb-8">
        <Link to="/" className="inline-flex items-center gap-2 text-2xl font-bold text-text-primary mb-6">
          <svg className="h-10 w-10 text-primary-500" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect width="32" height="32" rx="8" fill="currentColor" />
            <path d="M8 16L14 22L24 10" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>CodeStream</span>
        </Link>
        <h1 className="text-2xl font-bold text-text-primary">Welcome back</h1>
        <p className="text-text-secondary mt-2">Sign in to continue your learning journey</p>
      </div>

      <Card className="w-full">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <div>
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
              placeholder="you@example.com"
              autoComplete="email"
              leftIcon={<Mail className="h-5 w-5" aria-hidden="true" />}
              disabled={isLoading}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="login-password" className="block text-sm font-medium text-text-secondary">Password</label>
              <Link
                to="/forgot-password"
                className="text-sm text-primary-500 hover:text-primary-400 transition-colors"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              placeholder="••••••••"
              autoComplete="current-password"
              leftIcon={<Lock className="h-5 w-5" aria-hidden="true" />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-text-muted hover:text-text-primary transition-colors pointer-events-auto cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              }
              disabled={isLoading}
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-border-primary text-primary-600 focus:ring-2 focus:ring-primary-500/20"
              />
              <span className="text-sm text-text-secondary">Remember me</span>
            </label>
          </div>

          <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
            Sign In
          </Button>
        </form>

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border-primary" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-4 bg-bg-card text-text-muted">Or continue with</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleSocialLogin('github')}
            disabled={isLoading}
            className="gap-2"
          >
            <Github className="h-5 w-5" aria-hidden="true" />
            GitHub
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleSocialLogin('google')}
            disabled={isLoading}
            className="gap-2"
          >
            <Chrome className="h-5 w-5" aria-hidden="true" />
            Google
          </Button>
        </div>

        <p className="text-center text-sm text-text-muted mt-6">
          Don't have an account?{' '}
          <Link to="/register" className="text-primary-500 hover:text-primary-400 font-medium transition-colors">
            Create one
          </Link>
        </p>

        {/* Local Dev Quick-Fill (development builds only; Subscriber & Viewer accounts) */}
        {import.meta.env.DEV && (
          <div className="mt-6 pt-5 border-t border-border-primary">
            <p className="text-[11px] font-mono uppercase tracking-wider text-text-muted text-center mb-2.5">
              Local Test Accounts (Click to Fill)
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Subscriber', email: 'subscriber@codestream.io', pass: 'Subscriber123!' },
                { label: 'Viewer (Free)', email: 'freeuser@codestream.io', pass: 'FreeUser123!' },
              ].map((acct) => (
                <button
                  key={acct.label}
                  type="button"
                  onClick={() => {
                    setEmail(acct.email)
                    setPassword(acct.pass)
                    setErrors({})
                  }}
                  className="px-3 py-1.5 rounded-lg border border-border-primary bg-bg-secondary text-xs font-semibold text-text-secondary hover:border-primary-400 hover:text-primary-600 transition-colors cursor-pointer"
                >
                  {acct.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}