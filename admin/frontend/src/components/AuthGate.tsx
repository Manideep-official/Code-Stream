import { useState, useEffect, useRef } from 'react'
import { adminApi } from '../services/api'

interface AuthGateProps {
  onAuthenticated: (email: string) => void
  onToast: (message: string, kind: 'success' | 'error' | 'info') => void
}

export function AuthGate({ onAuthenticated, onToast }: AuthGateProps) {
  const [step, setStep] = useState<'email' | 'otp'>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', ''])
  const [loading, setLoading] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [alert, setAlert] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null)
  const inputRefs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  const sendCode = async (isResend = false) => {
    setAlert(null)
    const targetEmail = email.trim().toLowerCase()
    if (!targetEmail) {
      setAlert({ text: 'Please enter your authorized email address.', kind: 'error' })
      return
    }
    if (!isResend) setLoading(true)
    try {
      const res = await adminApi.requestOtp(targetEmail)
      if (!res.ok) {
        setAlert({ text: res.message || 'Access denied.', kind: 'error' })
        return
      }
      setStep('otp')
      setOtp(['', '', '', '', '', ''])
      setCooldown(res.cooldownSeconds ?? 60)
      setAlert({ text: '6-digit 2FA code sent. Check your inbox.', kind: 'ok' })
      onToast('2FA verification code sent!', 'success')
      window.setTimeout(() => inputRefs.current[0]?.focus(), 50)
    } catch {
      setAlert({ text: 'Network error. Verify the backend server is running.', kind: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const verifyCode = async (codeOverride?: string) => {
    const code = codeOverride ?? otp.join('')
    if (code.length !== 6) {
      setAlert({ text: 'Please enter all 6 digits.', kind: 'error' })
      return
    }
    setAlert(null)
    setLoading(true)
    try {
      const res = await adminApi.verifyOtp(email, code)
      if (!res.ok || !res.data) {
        setAlert({ text: res.message || 'Invalid 2FA code.', kind: 'error' })
        setOtp(['', '', '', '', '', ''])
        inputRefs.current[0]?.focus()
        return
      }
      onToast('Signed in securely!', 'success')
      onAuthenticated(res.data.email)
    } catch {
      setAlert({ text: 'Network error while verifying 2FA code.', kind: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const updateDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '')
    if (!clean) {
      const next = [...otp]
      next[index] = ''
      setOtp(next)
      return
    }
    const next = [...otp]
    for (let i = 0; i < clean.length && index + i < 6; i++) {
      next[index + i] = clean[i]
    }
    setOtp(next)
    const nextFocus = Math.min(index + clean.length, 5)
    inputRefs.current[nextFocus]?.focus()
    const joined = next.join('')
    if (joined.length === 6) {
      void verifyCode(joined)
    }
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      const next = [...otp]
      next[index - 1] = ''
      setOtp(next)
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const clean = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!clean) return
    e.preventDefault()
    const next = Array.from({ length: 6 }, (_, i) => clean[i] || '')
    setOtp(next)
    inputRefs.current[Math.min(clean.length - 1, 5)]?.focus()
    if (clean.length === 6) {
      void verifyCode(clean)
    }
  }

  return (
    <main className="container gate-container d-flex align-items-center justify-content-center py-5">
      <div className="card gate-card bg-white">
        <div className="mts-accent-bar" />
        <div className="card-body p-4 p-sm-5">
          <div className="text-center mb-4">
            <div className="brand-wordmark fs-3 mb-2">
              <span className="b-blue">Madhu</span>
              <span className="b-orange">Tech</span>
              <span className="b-blue">Skill</span>
            </div>
            <span
              className="badge rounded-pill bg-primary-subtle text-primary-emphasis border border-primary-subtle px-3 py-1 text-uppercase"
              style={{ fontSize: '0.68rem', letterSpacing: '0.06em' }}
            >
              <i className="bi bi-shield-lock-fill me-1" />
              Private Admin · 2FA
            </span>
          </div>

          {step === 'email' ? (
            <div>
              <h1 className="h5 fw-bold text-center mb-1">Owner Analytics Sign-In</h1>
              <p className="text-secondary small text-center mb-4">
                Enter your authorized Gmail address to receive a one-time 6-digit verification code.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void sendCode(false)
                }}
                noValidate
              >
                <div className="mb-3">
                  <label htmlFor="admin-email" className="form-label small fw-semibold text-secondary">
                    Authorized Email
                  </label>
                  <div className="input-group">
                    <span className="input-group-text bg-light">
                      <i className="bi bi-envelope text-secondary" />
                    </span>
                    <input
                      id="admin-email"
                      type="email"
                      className="form-control form-control-lg fs-6"
                      autoComplete="email"
                      placeholder="you@gmail.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={loading}
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-mts btn-lg w-100 fs-6 fw-semibold" disabled={loading}>
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                      Sending...
                    </>
                  ) : (
                    'Send 2FA Code'
                  )}
                </button>
              </form>
            </div>
          ) : (
            <div>
              <h1 className="h5 fw-bold text-center mb-1">Verify 6-Digit Code</h1>
              <p className="text-secondary small text-center mb-3">
                Enter the code sent to <strong className="text-dark">{email.trim().toLowerCase()}</strong>. Expires in 5 minutes.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void verifyCode()
                }}
                noValidate
              >
                <div className="d-flex justify-content-center gap-2 my-3" role="group" aria-label="One-time 2FA code">
                  {otp.map((digit, idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        inputRefs.current[idx] = el
                      }}
                      className="form-control otp-input"
                      inputMode="numeric"
                      maxLength={idx === 0 ? 6 : 1}
                      autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                      aria-label={`Digit ${idx + 1} of 6`}
                      value={digit}
                      onChange={(e) => updateDigit(idx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      onPaste={handlePaste}
                      disabled={loading}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="btn btn-mts btn-lg w-100 fs-6 fw-semibold"
                  disabled={loading || otp.join('').length !== 6}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />
                      Verifying...
                    </>
                  ) : (
                    'Verify & Open Dashboard'
                  )}
                </button>
                <div className="d-flex justify-content-between align-items-center mt-3">
                  <button
                    type="button"
                    className="btn btn-link btn-sm text-decoration-none p-0"
                    onClick={() => {
                      setStep('email')
                      setAlert(null)
                      setCooldown(0)
                    }}
                  >
                    <i className="bi bi-arrow-left me-1" />
                    Change email
                  </button>
                  <button
                    type="button"
                    className="btn btn-link btn-sm text-decoration-none fw-semibold p-0"
                    disabled={cooldown > 0 || loading}
                    onClick={() => void sendCode(true)}
                  >
                    {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {alert && (
            <div className={`alert mt-3 mb-0 small py-2 ${alert.kind === 'ok' ? 'alert-success' : 'alert-danger'}`} role="alert">
              {alert.text}
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
