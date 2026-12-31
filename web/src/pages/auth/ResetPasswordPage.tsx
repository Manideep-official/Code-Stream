'use client'

import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { Input } from '../../components/ui/Input'
import { Card } from '../../components/ui/Card'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { Lock, Eye, EyeOff, CheckCircle } from 'lucide-react'

export function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!token) {
      toast.error('Invalid or missing reset token')
      navigate('/forgot-password')
    }
  }, [token, navigate])

  const validateField = (name: string, value: string, passwordOverride?: string) => {
    if (name === 'password') {
      if (!value) return 'Password is required'
      if (value.length < 8) return 'Password must be at least 8 characters'
      if (!/[A-Z]/.test(value)) return 'Must contain at least one uppercase letter'
      if (!/[a-z]/.test(value)) return 'Must contain at least one lowercase letter'
      if (!/[0-9]/.test(value)) return 'Must contain at least one number'
      if (!/[!@#$%^&*]/.test(value)) return 'Must contain at least one special character'
    }
    if (name === 'confirmPassword') {
      if (!value) return 'Please confirm your password'
      if (value !== (passwordOverride ?? password)) return 'Passwords do not match'
    }
    return ''
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    if (name === 'password') setPassword(value)
    else setConfirmPassword(value)

    if (touched[name]) {
      const error = validateField(name, value)
      setErrors((prev) => ({ ...prev, [name]: error }))
    }
    if (name === 'password' && touched.confirmPassword) {
      const confirmError = validateField('confirmPassword', confirmPassword, value)
      setErrors((prev) => ({ ...prev, confirmPassword: confirmError }))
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

    const passwordError = validateField('password', password)
    if (passwordError) {
      newErrors.password = passwordError
      isValid = false
    }

    const confirmError = validateField('confirmPassword', confirmPassword)
    if (confirmError) {
      newErrors.confirmPassword = confirmError
      isValid = false
    }

    setErrors(newErrors)
    setTouched({ password: true, confirmPassword: true })
    return isValid
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm() || !token) return

    setIsLoading(true)
    try {
      const response = await api.post('/auth/confirm_password_reset/', {
        token,
        new_password: password,
        new_password_confirm: confirmPassword,
      })

      if (response.success) {
        setSubmitted(true)
        toast.success('Password has been reset successfully')
      } else {
        toast.error(response.error?.message || 'Failed to reset password')
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } }
      toast.error(err.response?.data?.error?.message || 'Failed to reset password')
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
        <h1 className="text-2xl font-bold text-text-primary mb-2">Password Reset Complete</h1>
        <p className="text-text-secondary mb-8">Your password has been successfully updated.</p>
        <Button asChild>
          <Link to="/login">Sign In with New Password</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="text-center mb-8">
        <Link to="/" className="inline-flex items-center justify-center mb-6" aria-label="MadhuTechSkills Home">
          <BrandLogo size="lg" />
        </Link>
        <h1 className="text-2xl font-bold text-text-primary">Reset your password</h1>
        <p className="text-text-secondary mt-2">Enter your new password below</p>
      </div>

      <Card className="w-full">
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          <div>
            <Input
              label="New Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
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
          </div>

          <div>
            <Input
              label="Confirm New Password"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              error={touched.confirmPassword ? errors.confirmPassword : undefined}
              placeholder="••••••••"
              autoComplete="new-password"
              leftIcon={<Lock className="h-5 w-5" aria-hidden="true" />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              }
              disabled={isLoading}
            />
          </div>

          <Button type="submit" className="w-full" size="lg" isLoading={isLoading}>
            Reset Password
          </Button>

          <p className="text-center text-sm text-text-muted">
            <Link to="/login" className="text-primary-500 hover:text-primary-400">
              Back to Sign In
            </Link>
          </p>
        </form>
      </Card>
    </div>
  )
}