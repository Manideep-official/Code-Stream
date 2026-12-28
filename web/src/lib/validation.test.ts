import { describe, it, expect } from 'vitest'
import { validatePasswordStrict, isPasswordStrong, getPasswordScore, isValidEmail } from './validation'

describe('validation helpers', () => {
  it('enforces all 5 password constraints', () => {
    expect(validatePasswordStrict('')).toBe('Password is required')
    expect(validatePasswordStrict('Ab1!')).toMatch(/8 characters/)
    expect(validatePasswordStrict('lowercase1!')).toMatch(/uppercase/)
    expect(validatePasswordStrict('UPPERCASE1!')).toMatch(/lowercase/)
    expect(validatePasswordStrict('NoNumbers!')).toMatch(/number/)
    expect(validatePasswordStrict('NoSpecial123')).toMatch(/special character/)
    expect(validatePasswordStrict('Strong123!')).toBe('')
    expect(isPasswordStrong('Strong123!')).toBe(true)
    expect(getPasswordScore('Strong123!')).toBe(5)
    expect(getPasswordScore('weak')).toBe(1)
  })

  it('validates email format', () => {
    expect(isValidEmail('user@example.com')).toBe(true)
    expect(isValidEmail('invalid-email')).toBe(false)
    expect(isValidEmail('  ')).toBe(false)
  })
})
