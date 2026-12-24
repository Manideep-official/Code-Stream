'use client'

import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, Lock, User, Phone, Eye, EyeOff, CheckCircle } from 'lucide-react'
import { Github, Chrome } from '../../components/ui/Icons'
import { cn } from '../../lib/utils'

const passwordRequirements = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { label: 'One number', test: (p: string) => /[0-9]/.test(p) },
  { label: 'One special character', test: (p: string) => /[!@#$%^&*]/.test(p) },
]

export function RegisterPage() {
  const navigate = useNavigate()
  const { login } = useAuthStore()

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showRequirements, setShowRequirements] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})

  const validateField = (name: string, value: string) => {
    switch (name) {
      case 'firstName':
        if (!value.trim()) return 'First name is required'
        if (value.trim().length < 2) return 'First name must be at least 2 characters'
        break
      case 'lastName':
        if (!value.trim()) return 'Last name is required'
        if (value.trim().length < 2) return 'Last name must be at least 2 characters'
        break
      case 'email':
        if (!value) return 'Email is required'
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Invalid email format'
        break
      case 'phone': {
        const cleaned = value.trim()
        const digits = cleaned.replace(/\D/g, '')
        if (!cleaned) return 'Mobile number is required'
        if (!/^\+?[0-9\-\s()]{7,20}$/.test(cleaned) || digits.length < 10 || digits.length > 10) {
          return 'Enter a valid mobile number (10–15 digits)'
        }
        break
      }
      case 'password':
        if (!value) return 'Password is required'
        if (value.length < 8) return 'Password must be at least 8 characters'
        break
      case 'confirmPassword':
        if (!value) return 'Please confirm your password'
        if (value !== formData.password) return 'Passwords do not match'
        break
    }
    return ''
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))

    // Validate on change after field has been touched
    if (touched[name]) {
      const error = validateField(name, value)
      setErrors((prev) => ({ ...prev, [name]: error }))
    }
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setTouched((prev) => ({ ...prev, [name]: true }))
    const error = validateField(name, value)
    setErrors((prev) => ({ ...prev, [name]: error }))
  }

  const validateForm = () => {
    let isValid = true
    const newErrors: Record<string, string> = {}

    Object.keys(formData).forEach((key) => {
      const error = validateField(key, formData[key as keyof typeof formData])
      if (error) {
        newErrors[key] = error
        isValid = false
      }
    })

    setErrors(newErrors)
    setTouched({
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      password: true,
      confirmPassword: true,
    })
    return isValid
  }

  const getPasswordStrength = (password: string) => {
    let score = 0
    passwordRequirements.forEach((req) => {
      if (req.test(password)) score++
    })
    return score
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return

    setIsLoading(true)
    try {
      const response = await api.register({
        email: formData.email.trim(),
        password: formData.password,
        password_confirm: formData.confirmPassword,
        first_name: formData.firstName.trim(),
        last_name: formData.lastName.trim(),
        phone: formData.phone.trim(),
      })

      if (response.success && response.data) {
        login(response.data.user, response.data.access)
        toast.success('Account created! Please verify your email.')
        navigate('/dashboard', { replace: true })
      } else {
        const details = response.error?.details
        if (details) {
          setErrors((prev) => ({
            ...prev,
            ...(details.email ? { email: details.email[0] } : {}),
            ...(details.phone ? { phone: details.phone[0] } : {}),
            ...(details.first_name ? { firstName: details.first_name[0] } : {}),
            ...(details.last_name ? { lastName: details.last_name[0] } : {}),
            ...(details.password ? { password: details.password[0] } : {}),
            ...(details.password_confirm ? { confirmPassword: details.password_confirm[0] } : {}),
          }))
        }
        toast.error(response.error?.message || 'Registration failed')
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string; details?: Record<string, string[]> } } } }
      const details = err.response?.data?.error?.details
      if (details) {
        setErrors((prev) => ({
          ...prev,
          ...(details.email ? { email: details.email[0] } : {}),
          ...(details.phone ? { phone: details.phone[0] } : {}),
          ...(details.first_name ? { firstName: details.first_name[0] } : {}),
          ...(details.last_name ? { lastName: details.last_name[0] } : {}),
          ...(details.password ? { password: details.password[0] } : {}),
          ...(details.password_confirm ? { confirmPassword: details.password_confirm[0] } : {}),
        }))
      }
      toast.error(err.response?.data?.error?.message || 'Registration failed. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSocialLogin = (provider: 'github' | 'google') => {
    window.location.href = `${import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'}/auth/social/${provider}/?next=/dashboard`
  }

  const passwordStrength = getPasswordStrength(formData.password)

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
        <h1 className="text-2xl font-bold text-text-primary">Create your account</h1>
        <p className="text-text-secondary mt-2">Start your 14-day free trial. No credit card required.</p>
      </div>

      <Card className="w-full">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Input
                label="First Name"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.firstName ? errors.firstName : undefined}
                placeholder="John"
                autoComplete="given-name"
                leftIcon={<User className="h-5 w-5" aria-hidden="true" />}
                disabled={isLoading}
              />
            </div>
            <div>
              <Input
                label="Last Name"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.lastName ? errors.lastName : undefined}
                placeholder="Doe"
                autoComplete="family-name"
                leftIcon={<User className="h-5 w-5" aria-hidden="true" />}
                disabled={isLoading}
              />
            </div>
          </div>

          <div>
            <Input
              label="Email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              onBlur={handleBlur}
              error={touched.email ? errors.email : undefined}
              placeholder="you@example.com"
              autoComplete="email"
              leftIcon={<Mail className="h-5 w-5" aria-hidden="true" />}
              disabled={isLoading}
            />
          </div>

          <div>
            <Input
              label="Mobile Number"
              name="phone"
              type="tel"
              value={formData.phone}
              onChange={handleChange}
              onBlur={handleBlur}
              error={touched.phone ? errors.phone : undefined}
              placeholder="+1 555 000 0000"
              helperText="Registration details (name, email, and mobile number) are permanent for account security."
              autoComplete="tel"
              leftIcon={<Phone className="h-5 w-5" aria-hidden="true" />}
              disabled={isLoading}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-text-secondary">Password</label>
              <button
                type="button"
                onClick={() => setShowRequirements(!showRequirements)}
                className="text-sm text-primary-500 hover:text-primary-400 transition-colors"
              >
                {showRequirements ? 'Hide' : 'Show'} requirements
              </button>
            </div>
            <Input
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={handleChange}
              onBlur={handleBlur}
              error={touched.password ? errors.password : undefined}
              placeholder="••••••••"
              autoComplete="new-password"
              leftIcon={<Lock className="h-5 w-5" aria-hidden="true" />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-text-muted hover:text-text-primary transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              }
              disabled={isLoading}
            />
            {showRequirements && (
              <div className="mt-3 p-3 bg-bg-tertiary rounded-lg space-y-1.5 animate-slide-down">
                {passwordRequirements.map((req, index) => {
                  const met = req.test(formData.password)
                  return (
                    <div key={index} className="flex items-center gap-2 text-sm">
                      <CheckCircle
                        className={cn('h-4 w-4 flex-shrink-0', met ? 'text-success-500' : 'text-text-muted')}
                        aria-hidden="true"
                      />
                      <span className={cn(met ? 'text-text-secondary' : 'text-text-muted')}>{req.label}</span>
                    </div>
                  )
                })}
              </div>
            )}
            {/* Password Strength Indicator */}
            {formData.password && (
              <div className="mt-2">
                <div className="flex gap-1 h-1.5">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <div
                      key={level}
                      className="flex-1 rounded transition-colors"
                      style={{
                        backgroundColor:
                          level <= passwordStrength
                            ? level <= 2
                              ? '#ef4444'
                              : level <= 3
                              ? '#f59e0b'
                              : '#22c55e'
                            : '#334155',
                      }}
                    />
                  ))}
                </div>
                <p className="text-xs text-text-muted mt-1">
                  Strength: {['Very Weak', 'Weak', 'Fair', 'Good', 'Strong'][passwordStrength - 1] || 'Very Weak'}
                </p>
              </div>
            )}
          </div>

          <div>
            <Input
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              value={formData.confirmPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              error={touched.confirmPassword ? errors.confirmPassword : undefined}
              placeholder="••••••••"
              autoComplete="new-password"
              leftIcon={<Lock className="h-5 w-5" aria-hidden="true" />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-text-muted hover:text-text-primary transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              }
              disabled={isLoading}
            />
          </div>

          <div className="flex items-start gap-2">
            <input
              type="checkbox"
              id="terms"
              required
              className="mt-0.5 h-4 w-4 rounded border-border-primary text-primary-600 focus:ring-2 focus:ring-primary-500/20"
            />
            <label htmlFor="terms" className="text-sm text-text-secondary">
              I agree to the{' '}
              <Link to="/terms" className="text-primary-500 hover:text-primary-400">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link to="/privacy" className="text-primary-500 hover:text-primary-400">
                Privacy Policy
              </Link>
            </label>
          </div>

          <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
            Create Account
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
          Already have an account?{' '}
          <Link to="/login" className="text-primary-500 hover:text-primary-400 font-medium transition-colors">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  )
}