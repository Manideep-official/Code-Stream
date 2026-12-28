import { describe, it, expect } from 'vitest'
import {
  COUNTRY_PHONE_RULES,
  getCountryByIso,
  sanitizeNationalNumber,
  validateNationalPhoneNumber,
  formatE164Phone,
} from './countries'

describe('country phone validation', () => {
  it('validates fixed-length countries strictly', () => {
    const india = getCountryByIso('IN')
    expect(validateNationalPhoneNumber('', india)).toBe('Mobile number is required')
    expect(validateNationalPhoneNumber('987654321', india)).toBe('Enter a valid India mobile number (10 digits)')
    expect(validateNationalPhoneNumber('9876543210', india)).toBe('')
    expect(validateNationalPhoneNumber('98765432101', india)).toBe('Enter a valid India mobile number (10 digits)')

    const singapore = getCountryByIso('SG')
    expect(validateNationalPhoneNumber('8123456', singapore)).toBe('Enter a valid Singapore mobile number (8 digits)')
    expect(validateNationalPhoneNumber('81234567', singapore)).toBe('')

    const china = getCountryByIso('CN')
    expect(validateNationalPhoneNumber('1380013800', china)).toBe('Enter a valid China mobile number (11 digits)')
    expect(validateNationalPhoneNumber('13800138000', china)).toBe('')
  })

  it('validates variable-length countries within min/max range', () => {
    const germany = getCountryByIso('DE')
    expect(validateNationalPhoneNumber('151234567', germany)).toBe('Enter a valid Germany mobile number (10–11 digits)')
    expect(validateNationalPhoneNumber('1512345678', germany)).toBe('')
    expect(validateNationalPhoneNumber('15123456789', germany)).toBe('')
    expect(validateNationalPhoneNumber('151234567890', germany)).toBe('Enter a valid Germany mobile number (10–11 digits)')
  })

  it('sanitizes non-digits and clamps to country maxLength', () => {
    const australia = getCountryByIso('AU')
    expect(sanitizeNationalNumber('412-345-678999', australia)).toBe('412345678')
  })

  it('formats E.164 phone numbers compatible with backend max_length=20 and 7–15 digit limit', () => {
    for (const country of COUNTRY_PHONE_RULES) {
      const sampleMin = '1'.repeat(country.minLength)
      const sampleMax = '1'.repeat(country.maxLength)
      const formattedMin = formatE164Phone(sampleMin, country)
      const formattedMax = formatE164Phone(sampleMax, country)
      const maxDigits = formattedMax.replace(/\D/g, '')

      expect(formattedMin.startsWith(country.dialCode)).toBe(true)
      expect(formattedMax.length).toBeLessThanOrEqual(20)
      expect(maxDigits.length).toBeGreaterThanOrEqual(7)
      expect(maxDigits.length).toBeLessThanOrEqual(15)
    }
  })

  it('falls back to default country (India +91) for unknown ISO codes', () => {
    expect(getCountryByIso('XX').iso).toBe('IN')
    expect(getCountryByIso('XX').dialCode).toBe('+91')
  })
})
