'use client'

import { useRef } from 'react'
import { cn } from '../../lib/utils'

interface OtpInputProps {
  value: string
  onChange: (value: string) => void
  length?: number
  disabled?: boolean
  error?: string
  autoFocus?: boolean
}

export function OtpInput({
  value,
  onChange,
  length = 6,
  disabled = false,
  error,
  autoFocus = false,
}: OtpInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([])
  const digits = Array.from({ length }, (_, idx) => value[idx] || '')

  const focusIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(length - 1, idx))
    inputsRef.current[clamped]?.focus()
    inputsRef.current[clamped]?.select()
  }

  const updateAt = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '')
    if (!cleaned) {
      const next = digits.slice()
      next[idx] = ''
      onChange(next.join('').slice(0, length))
      return
    }

    // Handle typing or pasting multiple digits
    const next = digits.slice()
    for (let i = 0; i < cleaned.length && idx + i < length; i++) {
      next[idx + i] = cleaned[i]
    }
    onChange(next.join('').slice(0, length))
    focusIndex(Math.min(idx + cleaned.length, length - 1))
  }

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!digits[idx] && idx > 0) {
        e.preventDefault()
        const next = digits.slice()
        next[idx - 1] = ''
        onChange(next.join(''))
        focusIndex(idx - 1)
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault()
      focusIndex(idx - 1)
    } else if (e.key === 'ArrowRight' && idx < length - 1) {
      e.preventDefault()
      focusIndex(idx + 1)
    }
  }

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    e.preventDefault()
    onChange(pasted)
    focusIndex(Math.min(pasted.length, length - 1))
  }

  return (
    <div className="w-full">
      <div className="flex items-center justify-center gap-1.5 sm:gap-2.5" role="group" aria-label="One-time verification code">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputsRef.current[idx] = el
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={idx === 0 ? length : 1}
            value={digit}
            autoFocus={autoFocus && idx === 0}
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            disabled={disabled}
            aria-label={`Digit ${idx + 1} of ${length}`}
            aria-invalid={error ? 'true' : 'false'}
            onChange={(e) => updateAt(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            className={cn(
              'flex-1 min-w-0 max-w-11 sm:max-w-12 h-11 sm:h-14 rounded-xl border bg-bg-card text-center font-mono text-lg sm:text-xl font-bold text-text-primary transition-all',
              'focus:outline-none focus:ring-2 focus:border-primary-500 focus:ring-primary-500/20',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              error
                ? 'border-error-500 focus:border-error-500 focus:ring-error-500/20'
                : digit
                  ? 'border-primary-400 bg-primary-50/40'
                  : 'border-border-primary'
            )}
          />
        ))}
      </div>
      {error && (
        <p className="mt-2 text-sm text-error-500 text-center" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
