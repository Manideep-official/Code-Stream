'use client'

import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { Input } from '../../components/ui/Input'
import { OtpInput } from '../../components/ui/OtpInput'
import { useAuthStore } from '../../store'
import { api } from '../../services/api'
import { safeRedirectPath, cn } from '../../lib/utils'
import {
  PASSWORD_REQUIREMENTS,
  isValidEmail,
  isPasswordStrong,
  validatePasswordStrict,
} from '../../lib/validation'
import {
  isFirebaseConfigured,
  signInWithGooglePopup,
  signInWithFirebaseEmail,
} from '../../lib/firebase'
import toast from 'react-hot-toast'
import { Mail, Lock, Eye, EyeOff, ArrowLeft, Clock, Check, Circle } from 'lucide-react'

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

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const stateCallback = (location.state as { callbackUrl?: string } | null)?.callbackUrl
  const callbackUrl = safeRedirectPath(searchParams.get('callbackUrl') || stateCallback, '/dashboard')
  const { login } = useAuthStore()

  const [authMode, setAuthMode] = useState<'password' | 'otp'>('password')
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordTouched, setPasswordTouched] = useState(false)
  const [otp, setOtp] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [accountNotFound, setAccountNotFound] = useState(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  const switchMode = (nextMode: 'password' | 'otp') => {
    setAuthMode(nextMode)
    setErrors({})
    setAccountNotFound(false)
    if (nextMode === 'otp') {
      setOtpStep('email')
      setOtp('')
    }
  }

  const validateEmail = (value = email) => {
    const trimmed = value.trim()
    if (!trimmed) return 'Email is required'
    if (!isValidEmail(trimmed)) return 'Invalid email format'
    return ''
  }

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    const emailError = validateEmail()
    if (emailError) newErrors.email = emailError
    const passwordError = validatePasswordStrict(password)
    if (passwordError) newErrors.password = passwordError
    setErrors(newErrors)
    setPasswordTouched(true)
    return Object.keys(newErrors).length === 0
  }

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextPassword = e.target.value
    setPassword(nextPassword)
    if (!passwordTouched) setPasswordTouched(true)
    const passwordError = validatePasswordStrict(nextPassword)
    setErrors((prev) => ({ ...prev, password: passwordError }))
  }

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextEmail = e.target.value
    setEmail(nextEmail)
    if (errors.email) {
      setErrors((prev) => ({ ...prev, email: validateEmail(nextEmail) }))
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // Strictly block submit on frontend before making any backend request
    if (!validateForm()) return

    const normalizedEmail = email.trim().toLowerCase()
    setIsLoading(true)
    try {
      if (isFirebaseConfigured()) {
        try {
          const idToken = await signInWithFirebaseEmail(normalizedEmail, password)
          const fbResponse = await api.firebaseGoogleLogin(idToken)
          const fbUser = fbResponse.data?.user
          const fbToken = fbResponse.data?.access
          if (fbResponse.success && fbUser && fbToken) {
            login(fbUser, fbToken)
            toast.success('Welcome back!')
            navigate(callbackUrl, { replace: true })
            return
          }
        } catch (fbError: unknown) {
          const fbCode = (fbError as { code?: string })?.code || ''
          const shouldFallback =
            fbCode === 'auth/user-not-found' ||
            fbCode === 'auth/invalid-credential' ||
            fbCode === 'auth/invalid-login-credentials'
          if (!shouldFallback) {
            throw fbError
          }
        }
      }

      const response = await api.login(normalizedEmail, password)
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
        code?: string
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
        (err.code === 'auth/too-many-requests'
          ? 'Too many failed attempts. Please try again later.'
          : 'Invalid email or password. Please try again.')
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSendLoginOtp = async (isResend = false) => {
    const emailError = validateEmail()
    if (emailError) {
      setErrors({ email: emailError })
      return
    }
    setErrors({})
    setAccountNotFound(false)
    if (isResend) setResending(true)
    else setIsLoading(true)

    try {
      const response = await api.sendOtp(email.trim().toLowerCase(), 'login_otp')
      if (response.success) {
        setOtpStep('code')
        setOtp('')
        setCooldown(response.data?.cooldown_seconds || RESEND_COOLDOWN_SECONDS)
        toast.success('A 6-digit sign-in code has been sent to your email')
      } else {
        setErrors({ email: response.error?.message || 'Failed to send sign-in code' })
      }
    } catch (error: unknown) {
      const err = error as {
        response?: { status?: number; data?: { error?: { code?: string; message?: string; retry_after?: number } } }
      }
      const code = err.response?.data?.error?.code
      const message = err.response?.data?.error?.message || 'Failed to send sign-in code'
      const retryAfter = err.response?.data?.error?.retry_after
      if (err.response?.status === 404 || code === 'account_not_found') {
        setAccountNotFound(true)
        setErrors({ email: message })
        toast.error('No account found for this email. Please create one first.')
      } else {
        if (retryAfter && retryAfter <= 120) {
          setCooldown(retryAfter)
        }
        setErrors({ otp: message, email: message })
        toast.error(message)
      }
    } finally {
      setIsLoading(false)
      setResending(false)
    }
  }

  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (otp.length !== 6) {
      setErrors({ otp: 'Please enter all 6 digits of your sign-in code' })
      return
    }

    setErrors({})
    setIsLoading(true)
    try {
      const response = await api.verifyOtp(email.trim().toLowerCase(), otp, 'login_otp')
      const userData = response.data?.user
      const token = response.data?.access
      if (response.success && userData && token) {
        login(userData, token)
        toast.success('Welcome back!')
        navigate(callbackUrl, { replace: true })
      } else {
        setErrors({ otp: response.error?.message || 'Invalid sign-in code' })
      }
    } catch (error: unknown) {
      const err = error as { response?: { data?: { error?: { message?: string } } } }
      const message = err.response?.data?.error?.message || 'Invalid or expired sign-in code'
      setErrors({ otp: message })
      setOtp('')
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
        navigate(callbackUrl, { replace: true })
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

  const isPasswordFormReady = isValidEmail(email) && isPasswordStrong(password)
  const anyBusy = isLoading || isGoogleLoading

  return (
    <div className="w-full max-w-[440px] mx-auto">
      <div className="bg-bg-card border border-border-primary rounded-2xl shadow-xl shadow-slate-900/5 overflow-hidden">
        {/* Subtle brand accent bar */}
        <div
          className="h-1 w-full"
          style={{ background: 'linear-gradient(90deg, #0068b7 0%, #0d9488 55%, #f36f00 100%)' }}
          aria-hidden="true"
        />

        <div className="p-6 sm:p-8">
          <div className="text-center mb-7">
            <Link to="/" className="inline-flex items-center justify-center mb-5" aria-label="MadhuTechSkills Home">
              <BrandLogo size="lg" />
            </Link>
            <h1 className="font-display text-2xl font-bold tracking-tight text-text-primary">
              Sign in to your account
            </h1>
            <p className="text-sm text-text-secondary mt-1.5">
              Continue learning with MadhuTechSkills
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
              <span className="px-3 bg-bg-card text-text-muted font-medium">or sign in with email</span>
            </div>
          </div>

          {/* Segmented Auth Mode Toggle */}
          <div
            className="grid grid-cols-2 p-1 mb-5 rounded-xl bg-bg-tertiary border border-border-primary"
            role="tablist"
            aria-label="Sign-in method"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'password'}
              onClick={() => switchMode('password')}
              className={cn(
                'py-2 px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer',
                authMode === 'password'
                  ? 'bg-bg-card text-text-primary shadow-sm border border-border-primary/80'
                  : 'text-text-muted hover:text-text-primary'
              )}
            >
              Password
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'otp'}
              onClick={() => switchMode('otp')}
              className={cn(
                'py-2 px-3 rounded-lg text-sm font-semibold transition-all cursor-pointer',
                authMode === 'otp'
                  ? 'bg-bg-card text-text-primary shadow-sm border border-border-primary/80'
                  : 'text-text-muted hover:text-text-primary'
              )}
            >
              Email OTP
            </button>
          </div>

          {authMode === 'password' ? (
            <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
              <Input
                label="Email address"
                type="email"
                value={email}
                onChange={handleEmailChange}
                error={errors.email}
                placeholder="you@example.com"
                autoComplete="email"
                leftIcon={<Mail className="h-4.5 w-4.5" aria-hidden="true" />}
                disabled={anyBusy}
              />

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-password" className="block text-sm font-medium text-text-secondary">
                    Password
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium text-primary-600 hover:text-primary-500 transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={handlePasswordChange}
                  onBlur={() => {
                    setPasswordTouched(true)
                    setErrors((prev) => ({ ...prev, password: validatePasswordStrict(password) }))
                  }}
                  error={passwordTouched ? errors.password : undefined}
                  placeholder="Enter your password"
                  autoComplete="current-password"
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

                {passwordTouched && !isPasswordStrong(password) && (
                  <div
                    className="mt-2.5 p-3 bg-bg-tertiary/80 border border-border-primary rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5"
                    aria-live="polite"
                  >
                    {PASSWORD_REQUIREMENTS.map((req) => {
                      const met = req.test(password)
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

              <div className="pt-1">
                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  isLoading={isLoading}
                  disabled={!isPasswordFormReady || isGoogleLoading}
                >
                  Sign In
                </Button>
              </div>
            </form>
          ) : otpStep === 'email' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleSendLoginOtp(false)
              }}
              className="space-y-4"
              noValidate
            >
              <Input
                label="Email address"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (errors.email) setErrors({})
                  if (accountNotFound) setAccountNotFound(false)
                }}
                error={accountNotFound ? undefined : errors.email}
                placeholder="you@example.com"
                autoComplete="email"
                leftIcon={<Mail className="h-4.5 w-4.5" aria-hidden="true" />}
                disabled={anyBusy}
              />

              {accountNotFound ? (
                <div
                  className="p-3.5 rounded-xl bg-warning-500/10 border border-warning-500/30 text-sm text-text-primary space-y-2"
                  role="alert"
                >
                  <p className="font-medium text-warning-700">
                    No account found for <span className="font-semibold break-all">{email.trim().toLowerCase()}</span>.
                  </p>
                  <Link
                    to="/register"
                    className="inline-flex items-center font-semibold text-primary-600 hover:text-primary-500 underline underline-offset-2"
                  >
                    Create an account &rarr;
                  </Link>
                </div>
              ) : (
                <p className="text-xs text-text-muted leading-relaxed">
                  We&apos;ll check your account and send a single-use 6-digit code to sign in without a password.
                </p>
              )}

              <Button type="submit" className="w-full" size="lg" isLoading={isLoading} disabled={isGoogleLoading}>
                Send 6-Digit Code
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyLoginOtp} className="space-y-5" noValidate>
              <p className="text-sm text-text-secondary text-center">
                Enter the 6-digit code sent to{' '}
                <strong className="text-text-primary break-all">{email.trim().toLowerCase()}</strong>
              </p>

              <OtpInput
                value={otp}
                onChange={(val) => {
                  setOtp(val)
                  if (errors.otp) setErrors({})
                }}
                error={errors.otp}
                disabled={anyBusy}
                autoFocus
              />

              <Button
                type="submit"
                className="w-full"
                size="lg"
                isLoading={isLoading}
                disabled={otp.length !== 6 || isGoogleLoading}
              >
                Verify &amp; Sign In
              </Button>

              <div className="flex items-center gap-2 px-3 py-2 bg-bg-tertiary rounded-lg text-xs text-text-muted">
                <Clock className="h-3.5 w-3.5 text-warning-500 shrink-0" aria-hidden="true" />
                <span>Code expires in 5 minutes.</span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep('email')
                    setOtp('')
                    setErrors({})
                  }}
                  disabled={anyBusy}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text-primary cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Change email
                </button>
                <button
                  type="button"
                  onClick={() => handleSendLoginOtp(true)}
                  disabled={cooldown > 0 || anyBusy || resending}
                  className="text-xs font-semibold text-primary-600 hover:text-primary-500 cursor-pointer disabled:text-text-muted disabled:cursor-not-allowed"
                >
                  {resending ? 'Sending...' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="px-6 sm:px-8 py-4 bg-bg-secondary/60 border-t border-border-primary text-center">
          <p className="text-sm text-text-secondary">
            New to MadhuTechSkills?{' '}
            <Link to="/register" className="text-primary-600 hover:text-primary-500 font-semibold transition-colors">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
