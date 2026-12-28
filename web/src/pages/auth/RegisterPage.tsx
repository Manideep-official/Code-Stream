'use client'

import { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { Input } from '../../components/ui/Input'
import { OtpInput } from '../../components/ui/OtpInput'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import toast from 'react-hot-toast'
import { Mail, Lock, User, Phone, Eye, EyeOff, Check, Circle, ChevronDown, ShieldCheck } from 'lucide-react'
import { cn } from '../../lib/utils'
import {
  COUNTRY_PHONE_RULES,
  DEFAULT_COUNTRY_ISO,
  formatE164Phone,
  formatPhoneLengthLabel,
  getCountryByIso,
  sanitizeNationalNumber,
  validateNationalPhoneNumber,
} from '../../lib/countries'
import {
  PASSWORD_REQUIREMENTS,
  getPasswordScore,
  isPasswordStrong,
  isValidEmail,
  validatePasswordStrict,
} from '../../lib/validation'
import {
  isFirebaseConfigured,
  signInWithGooglePopup,
  registerWithFirebaseEmail,
} from '../../lib/firebase'

const RESEND_COOLDOWN_SECONDS = 60

function GoogleMark() {
  return (
    <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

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
  const [countryIso, setCountryIso] = useState(DEFAULT_COUNTRY_ISO)
  const selectedCountry = getCountryByIso(countryIso)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})

  // Pre-registration email OTP verification state
  const [otpSent, setOtpSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [otpSending, setOtpSending] = useState(false)
  const [otpVerifying, setOtpVerifying] = useState(false)
  const [otpError, setOtpError] = useState('')
  const [otpCooldown, setOtpCooldown] = useState(0)
  const [emailVerificationToken, setEmailVerificationToken] = useState('')
  const isEmailVerified = Boolean(emailVerificationToken)

  useEffect(() => {
    if (otpCooldown <= 0) return
    const timer = window.setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [otpCooldown])

  const validateField = (name: string, value: string, passwordOverride?: string) => {
    switch (name) {
      case 'firstName':
        if (!value.trim()) return 'First name is required'
        if (value.trim().length < 2) return 'At least 2 characters'
        break
      case 'lastName':
        if (!value.trim()) return 'Last name is required'
        if (value.trim().length < 2) return 'At least 2 characters'
        break
      case 'email':
        if (!value.trim()) return 'Email is required'
        if (!isValidEmail(value)) return 'Invalid email format'
        break
      case 'phone':
        return validateNationalPhoneNumber(value, selectedCountry)
      case 'password':
        return validatePasswordStrict(value)
      case 'confirmPassword':
        if (!value) return 'Please confirm your password'
        if (value !== (passwordOverride ?? formData.password)) return 'Passwords do not match'
        break
    }
    return ''
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    const nextValue = name === 'phone' ? sanitizeNationalNumber(value, selectedCountry) : value
    setFormData((prev) => ({ ...prev, [name]: nextValue }))

    if (name === 'email' && (otpSent || emailVerificationToken)) {
      setOtpSent(false)
      setOtpCode('')
      setOtpError('')
      setEmailVerificationToken('')
    }

    if (touched[name]) {
      setErrors((prev) => ({ ...prev, [name]: validateField(name, nextValue) }))
    }
    if (name === 'password' && touched.confirmPassword) {
      setErrors((prev) => ({
        ...prev,
        confirmPassword: validateField('confirmPassword', formData.confirmPassword, nextValue),
      }))
    }
  }

  const handleCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextIso = e.target.value
    const nextCountry = getCountryByIso(nextIso)
    const nextPhone = sanitizeNationalNumber(formData.phone, nextCountry)

    setCountryIso(nextIso)
    setFormData((prev) => ({ ...prev, phone: nextPhone }))

    if (touched.phone) {
      setErrors((prev) => ({ ...prev, phone: validateNationalPhoneNumber(nextPhone, nextCountry) }))
    }
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setTouched((prev) => ({ ...prev, [name]: true }))
    setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }))
  }

  const handleSendSignupOtp = async () => {
    const emailError = validateField('email', formData.email)
    setTouched((prev) => ({ ...prev, email: true }))
    if (emailError) {
      setErrors((prev) => ({ ...prev, email: emailError }))
      return
    }
    if (otpCooldown > 0) return

    setOtpSending(true)
    setOtpError('')
    setErrors((prev) => ({ ...prev, email: '' }))
    try {
      const response = await api.sendOtp(formData.email.trim().toLowerCase(), 'signup_verify')
      if (response.success) {
        setOtpSent(true)
        setOtpCode('')
        setOtpCooldown(response.data?.cooldown_seconds || RESEND_COOLDOWN_SECONDS)
        toast.success('6-digit OTP sent to your email!')
      } else {
        setErrors((prev) => ({ ...prev, email: response.error?.message || 'Could not send OTP' }))
      }
    } catch (error: unknown) {
      const err = error as {
        response?: { data?: { error?: { message?: string; retry_after?: number } } }
      }
      const message = err.response?.data?.error?.message || 'Failed to send verification OTP.'
      const retryAfter = err.response?.data?.error?.retry_after
      if (retryAfter && retryAfter <= 120) {
        setOtpCooldown(retryAfter)
      }
      setErrors((prev) => ({ ...prev, email: message }))
      toast.error(message)
    } finally {
      setOtpSending(false)
    }
  }

  const handleVerifySignupOtp = async () => {
    if (otpCode.length !== 6) {
      setOtpError('Enter all 6 digits of your verification code')
      return
    }
    setOtpVerifying(true)
    setOtpError('')
    try {
      const response = await api.verifyOtp(formData.email.trim().toLowerCase(), otpCode, 'signup_verify')
      const token = response.data?.email_verification_token
      if (response.success && token) {
        setEmailVerificationToken(token)
        setOtpSent(false)
        setOtpCode('')
        setErrors((prev) => ({ ...prev, email: '' }))
        toast.success('Email verified! You can now create your account.')
      } else {
        setOtpError(response.error?.message || 'Invalid verification code')
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } }
      setOtpError(err.response?.data?.error?.message || 'Invalid or expired verification code')
      setOtpCode('')
    } finally {
      setOtpVerifying(false)
    }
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

    if (!isEmailVerified) {
      newErrors.email = newErrors.email || 'Verify your email with the 6-digit OTP first'
      isValid = false
    }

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validateForm()) return

    setIsLoading(true)
    try {
      const response = await api.register({
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        password_confirm: formData.confirmPassword,
        first_name: formData.firstName.trim(),
        last_name: formData.lastName.trim(),
        phone: formatE164Phone(formData.phone, selectedCountry),
        email_verification_token: emailVerificationToken,
      })

      if (response.success && response.data) {
        if (isFirebaseConfigured()) {
          try {
            await registerWithFirebaseEmail(formData.email.trim().toLowerCase(), formData.password)
          } catch (fbError: unknown) {
            const fbCode = (fbError as { code?: string })?.code || ''
            if (fbCode !== 'auth/email-already-in-use') {
              console.warn('Firebase email/password sync skipped:', fbCode || fbError)
            }
          }
        }
        login(response.data.user, response.data.access)
        toast.success('Account created and verified! Welcome to MadhuTechSkill.')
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
      const err = error as {
        response?: { data?: { error?: { message?: string; details?: Record<string, string[]> } } }
      }
      const details = err.response?.data?.error?.details
      if (details) {
        if (details.email_verification_token) {
          setEmailVerificationToken('')
          setOtpSent(false)
          setErrors((prev) => ({ ...prev, email: details.email_verification_token![0] }))
        }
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

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true)
    try {
      const idToken = await signInWithGooglePopup()
      const response = await api.firebaseGoogleLogin(idToken)
      const userData = response.data?.user
      const token = response.data?.access
      if (response.success && userData && token) {
        login(userData, token)
        toast.success('Signed in with Google!')
        navigate('/dashboard', { replace: true })
      } else {
        toast.error(response.error?.message || 'Google sign-in failed')
      }
    } catch (error: unknown) {
      const err = error as {
        code?: string
        message?: string
        response?: { data?: { error?: { message?: string } } }
      }
      if (err.code === 'auth/popup-closed-by-user') return
      const message =
        err.response?.data?.error?.message ||
        err.message ||
        'Google sign-in failed. Please try again.'
      toast.error(message)
    } finally {
      setIsGoogleLoading(false)
    }
  }

  const passwordStrength = getPasswordScore(formData.password)
  const passwordReady = isPasswordStrong(formData.password)
  const anyBusy = isLoading || isGoogleLoading

  return (
    <div className="w-full max-w-[490px] mx-auto">
      <div className="bg-bg-card border border-border-primary rounded-2xl shadow-xl shadow-slate-900/5 overflow-hidden">
        {/* Subtle brand accent bar */}
        <div
          className="h-1 w-full"
          style={{ background: 'linear-gradient(90deg, #0068b7 0%, #0d9488 55%, #f36f00 100%)' }}
          aria-hidden="true"
        />

        <div className="p-6 sm:p-8">
          <div className="text-center mb-7">
            <Link to="/" className="inline-flex items-center justify-center mb-5" aria-label="MadhuTechSkill Home">
              <BrandLogo size="lg" />
            </Link>
            <h1 className="font-display text-2xl font-bold tracking-tight text-text-primary">
              Create your account
            </h1>
            <p className="text-sm text-text-secondary mt-1.5">
              Start learning with verified credentials on MadhuTechSkill
            </p>
          </div>

          {/* Primary Google SSO */}
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={handleGoogleSignIn}
            isLoading={isGoogleLoading}
            disabled={isLoading}
            className="w-full gap-2.5 bg-white text-slate-900 border border-slate-300 hover:bg-slate-100 hover:text-slate-900 hover:border-slate-400 font-medium shadow-xs"
          >
            {!isGoogleLoading && <GoogleMark />}
            Continue with Google
          </Button>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border-primary" />
            </div>
            <div className="relative flex justify-center text-xs uppercase tracking-wider">
              <span className="px-3 bg-bg-card text-text-muted font-medium">or register with email</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                label="First name"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.firstName ? errors.firstName : undefined}
                placeholder="John"
                autoComplete="given-name"
                leftIcon={<User className="h-4.5 w-4.5" aria-hidden="true" />}
                disabled={anyBusy}
              />
              <Input
                label="Last name"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.lastName ? errors.lastName : undefined}
                placeholder="Doe"
                autoComplete="family-name"
                leftIcon={<User className="h-4.5 w-4.5" aria-hidden="true" />}
                disabled={anyBusy}
              />
            </div>

            {/* Email + Pre-Registration OTP Cross-Verification */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="register-email" className="block text-sm font-medium text-text-secondary">
                  Email address
                </label>
                {isEmailVerified && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmailVerificationToken('')
                      setOtpSent(false)
                      setOtpCode('')
                      setOtpError('')
                    }}
                    className="text-xs font-medium text-primary-600 hover:text-primary-500 cursor-pointer"
                  >
                    Change
                  </button>
                )}
              </div>
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <Input
                    id="register-email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={touched.email ? errors.email : undefined}
                    placeholder="you@example.com"
                    autoComplete="email"
                    leftIcon={<Mail className="h-4.5 w-4.5" aria-hidden="true" />}
                    disabled={anyBusy || isEmailVerified}
                  />
                </div>
                {isEmailVerified ? (
                  <div className="shrink-0 h-[42px] px-3 rounded-xl bg-success-500/10 border border-success-500/30 text-success-600 text-xs font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    Verified
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSendSignupOtp}
                    isLoading={otpSending}
                    disabled={anyBusy || otpCooldown > 0 || !isValidEmail(formData.email)}
                    className="shrink-0 h-[42px] px-3.5 text-sm whitespace-nowrap"
                  >
                    {otpCooldown > 0 ? `${otpCooldown}s` : otpSent ? 'Resend' : 'Send OTP'}
                  </Button>
                )}
              </div>

              {otpSent && !isEmailVerified && (
                <div className="mt-3 p-4 rounded-xl bg-bg-tertiary/80 border border-border-primary space-y-3">
                  <p className="text-xs text-text-secondary text-center">
                    Enter the 6-digit code sent to{' '}
                    <strong className="text-text-primary break-all">{formData.email.trim().toLowerCase()}</strong>
                  </p>
                  <OtpInput
                    value={otpCode}
                    onChange={(val) => {
                      setOtpCode(val)
                      if (otpError) setOtpError('')
                    }}
                    error={otpError}
                    disabled={otpVerifying || anyBusy}
                    autoFocus
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="w-full"
                    onClick={handleVerifySignupOtp}
                    isLoading={otpVerifying}
                    disabled={otpCode.length !== 6 || anyBusy}
                  >
                    Verify Code
                  </Button>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="register-phone" className="block text-sm font-medium text-text-secondary mb-1.5">
                Mobile number
              </label>
              <div className="flex items-start gap-2">
                <div className="relative shrink-0 self-start h-[42px] rounded-xl focus-within:ring-2 focus-within:ring-primary-500/20 focus-within:border-primary-500">
                  <div
                    className="pointer-events-none flex items-center gap-1.5 rounded-xl bg-bg-card border border-border-primary px-2.5 h-full text-sm text-text-primary transition-colors"
                    aria-hidden="true"
                  >
                    <span className="text-base leading-none">{selectedCountry.flag}</span>
                    <span className="font-medium tabular-nums">{selectedCountry.dialCode}</span>
                    <ChevronDown className="h-3.5 w-3.5 text-text-muted" />
                  </div>
                  <select
                    aria-label="Country code"
                    value={countryIso}
                    onChange={handleCountryChange}
                    disabled={anyBusy}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                  >
                    {COUNTRY_PHONE_RULES.map((country) => (
                      <option key={country.iso} value={country.iso}>
                        {country.flag} {country.name} ({country.dialCode})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 min-w-0">
                  <Input
                    id="register-phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={selectedCountry.maxLength}
                    value={formData.phone}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    error={touched.phone ? errors.phone : undefined}
                    placeholder={selectedCountry.placeholder}
                    autoComplete="tel-national"
                    leftIcon={<Phone className="h-4.5 w-4.5" aria-hidden="true" />}
                    disabled={anyBusy}
                  />
                </div>
              </div>
              <p className="mt-1.5 text-xs text-text-muted">
                {selectedCountry.name} ({selectedCountry.dialCode}): {formatPhoneLengthLabel(selectedCountry)}. Name, email, and mobile number cannot be changed later.
              </p>
            </div>

            <div>
              <Input
                id="register-password"
                label="Password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={handleChange}
                onBlur={handleBlur}
                error={touched.password ? errors.password : undefined}
                placeholder="Create a strong password"
                autoComplete="new-password"
                leftIcon={<Lock className="h-4.5 w-4.5" aria-hidden="true" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                }
                disabled={anyBusy}
              />

              {formData.password && (
                <div className="mt-2.5 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex flex-1 gap-1 h-1.5">
                      {[1, 2, 3, 4, 5].map((level) => (
                        <div
                          key={level}
                          className="flex-1 rounded-full transition-colors"
                          style={{
                            backgroundColor:
                              level <= passwordStrength
                                ? level <= 2
                                  ? '#ef4444'
                                  : level <= 3
                                  ? '#f59e0b'
                                  : '#10b981'
                                : '#e2e8f0',
                          }}
                        />
                      ))}
                    </div>
                    <span className="text-[11px] font-medium text-text-muted shrink-0">
                      {['Very Weak', 'Weak', 'Fair', 'Good', 'Strong'][passwordStrength - 1] || 'Very Weak'}
                    </span>
                  </div>

                  {!passwordReady && (
                    <div className="p-3 bg-bg-tertiary/80 border border-border-primary rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
                      {PASSWORD_REQUIREMENTS.map((req) => {
                        const met = req.test(formData.password)
                        return (
                          <div key={req.label} className="flex items-center gap-1.5 text-[11.5px] leading-snug">
                            {met ? (
                              <Check className="h-3.5 w-3.5 shrink-0 text-success-600" aria-hidden="true" />
                            ) : (
                              <Circle className="h-3 w-3 shrink-0 text-text-muted/60" aria-hidden="true" />
                            )}
                            <span className={cn(met ? 'text-success-600 font-medium' : 'text-text-muted')}>
                              {req.label}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Input
              id="register-confirm-password"
              label="Confirm password"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              value={formData.confirmPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              error={touched.confirmPassword ? errors.confirmPassword : undefined}
              placeholder="Re-enter your password"
              autoComplete="new-password"
              leftIcon={<Lock className="h-4.5 w-4.5" aria-hidden="true" />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="text-text-muted hover:text-text-primary transition-colors cursor-pointer"
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                >
                  {showConfirmPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              }
              disabled={anyBusy}
            />

            <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
              <input
                type="checkbox"
                id="terms"
                required
                className="mt-0.5 h-4 w-4 rounded border-border-primary text-primary-600 focus:ring-2 focus:ring-primary-500/20"
              />
              <span className="text-xs text-text-secondary leading-relaxed">
                I agree to the{' '}
                <Link to="/terms" className="text-primary-600 hover:text-primary-500 font-medium">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link to="/privacy" className="text-primary-600 hover:text-primary-500 font-medium">
                  Privacy Policy
                </Link>
              </span>
            </label>

            <div className="pt-1">
              <Button
                type="submit"
                className="w-full"
                size="lg"
                isLoading={isLoading}
                disabled={!isEmailVerified || !passwordReady || isGoogleLoading}
              >
                {isEmailVerified ? 'Create Account' : 'Verify Email to Create Account'}
              </Button>
            </div>
          </form>
        </div>

        <div className="px-6 sm:px-8 py-4 bg-bg-secondary/60 border-t border-border-primary text-center">
          <p className="text-sm text-text-secondary">
            Already have an account?{' '}
            <Link to="/login" className="text-primary-600 hover:text-primary-500 font-semibold transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
