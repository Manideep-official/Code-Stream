export interface CountryPhoneRule {
  iso: string
  name: string
  flag: string
  dialCode: string
  minLength: number
  maxLength: number
  placeholder: string
}

export const DEFAULT_COUNTRY_ISO = 'IN'

export const COUNTRY_PHONE_RULES: CountryPhoneRule[] = [
  { iso: 'US', name: 'United States', flag: '🇺🇸', dialCode: '+1', minLength: 10, maxLength: 10, placeholder: '5550000000' },
  { iso: 'CA', name: 'Canada', flag: '🇨🇦', dialCode: '+1', minLength: 10, maxLength: 10, placeholder: '4165550199' },
  { iso: 'IN', name: 'India', flag: '🇮🇳', dialCode: '+91', minLength: 10, maxLength: 10, placeholder: '9876543210' },
  { iso: 'GB', name: 'United Kingdom', flag: '🇬🇧', dialCode: '+44', minLength: 10, maxLength: 10, placeholder: '7700900123' },
  { iso: 'AU', name: 'Australia', flag: '🇦🇺', dialCode: '+61', minLength: 9, maxLength: 9, placeholder: '412345678' },
  { iso: 'AR', name: 'Argentina', flag: '🇦🇷', dialCode: '+54', minLength: 10, maxLength: 10, placeholder: '9112345678' },
  { iso: 'AT', name: 'Austria', flag: '🇦🇹', dialCode: '+43', minLength: 10, maxLength: 11, placeholder: '6641234567' },
  { iso: 'BD', name: 'Bangladesh', flag: '🇧🇩', dialCode: '+880', minLength: 10, maxLength: 10, placeholder: '1712345678' },
  { iso: 'BE', name: 'Belgium', flag: '🇧🇪', dialCode: '+32', minLength: 9, maxLength: 9, placeholder: '470123456' },
  { iso: 'BR', name: 'Brazil', flag: '🇧🇷', dialCode: '+55', minLength: 10, maxLength: 11, placeholder: '11987654321' },
  { iso: 'CH', name: 'Switzerland', flag: '🇨🇭', dialCode: '+41', minLength: 9, maxLength: 9, placeholder: '781234567' },
  { iso: 'CL', name: 'Chile', flag: '🇨🇱', dialCode: '+56', minLength: 9, maxLength: 9, placeholder: '912345678' },
  { iso: 'CN', name: 'China', flag: '🇨🇳', dialCode: '+86', minLength: 11, maxLength: 11, placeholder: '13800138000' },
  { iso: 'CO', name: 'Colombia', flag: '🇨🇴', dialCode: '+57', minLength: 10, maxLength: 10, placeholder: '3001234567' },
  { iso: 'DE', name: 'Germany', flag: '🇩🇪', dialCode: '+49', minLength: 10, maxLength: 11, placeholder: '15123456789' },
  { iso: 'DK', name: 'Denmark', flag: '🇩🇰', dialCode: '+45', minLength: 8, maxLength: 8, placeholder: '20123456' },
  { iso: 'EG', name: 'Egypt', flag: '🇪🇬', dialCode: '+20', minLength: 10, maxLength: 10, placeholder: '1001234567' },
  { iso: 'ES', name: 'Spain', flag: '🇪🇸', dialCode: '+34', minLength: 9, maxLength: 9, placeholder: '612345678' },
  { iso: 'FI', name: 'Finland', flag: '🇫🇮', dialCode: '+358', minLength: 9, maxLength: 10, placeholder: '401234567' },
  { iso: 'FR', name: 'France', flag: '🇫🇷', dialCode: '+33', minLength: 9, maxLength: 9, placeholder: '612345678' },
  { iso: 'HK', name: 'Hong Kong', flag: '🇭🇰', dialCode: '+852', minLength: 8, maxLength: 8, placeholder: '51234567' },
  { iso: 'ID', name: 'Indonesia', flag: '🇮🇩', dialCode: '+62', minLength: 9, maxLength: 12, placeholder: '81234567890' },
  { iso: 'IE', name: 'Ireland', flag: '🇮🇪', dialCode: '+353', minLength: 9, maxLength: 9, placeholder: '851234567' },
  { iso: 'IL', name: 'Israel', flag: '🇮🇱', dialCode: '+972', minLength: 9, maxLength: 9, placeholder: '501234567' },
  { iso: 'IT', name: 'Italy', flag: '🇮🇹', dialCode: '+39', minLength: 9, maxLength: 10, placeholder: '3123456789' },
  { iso: 'JP', name: 'Japan', flag: '🇯🇵', dialCode: '+81', minLength: 10, maxLength: 10, placeholder: '9012345678' },
  { iso: 'KE', name: 'Kenya', flag: '🇰🇪', dialCode: '+254', minLength: 9, maxLength: 9, placeholder: '712345678' },
  { iso: 'KR', name: 'South Korea', flag: '🇰🇷', dialCode: '+82', minLength: 9, maxLength: 10, placeholder: '1012345678' },
  { iso: 'LK', name: 'Sri Lanka', flag: '🇱🇰', dialCode: '+94', minLength: 9, maxLength: 9, placeholder: '712345678' },
  { iso: 'MX', name: 'Mexico', flag: '🇲🇽', dialCode: '+52', minLength: 10, maxLength: 10, placeholder: '5512345678' },
  { iso: 'MY', name: 'Malaysia', flag: '🇲🇾', dialCode: '+60', minLength: 9, maxLength: 10, placeholder: '123456789' },
  { iso: 'NG', name: 'Nigeria', flag: '🇳🇬', dialCode: '+234', minLength: 10, maxLength: 10, placeholder: '8021234567' },
  { iso: 'NL', name: 'Netherlands', flag: '🇳🇱', dialCode: '+31', minLength: 9, maxLength: 9, placeholder: '612345678' },
  { iso: 'NO', name: 'Norway', flag: '🇳🇴', dialCode: '+47', minLength: 8, maxLength: 8, placeholder: '41234567' },
  { iso: 'NP', name: 'Nepal', flag: '🇳🇵', dialCode: '+977', minLength: 10, maxLength: 10, placeholder: '9841234567' },
  { iso: 'NZ', name: 'New Zealand', flag: '🇳🇿', dialCode: '+64', minLength: 8, maxLength: 10, placeholder: '211234567' },
  { iso: 'PH', name: 'Philippines', flag: '🇵🇭', dialCode: '+63', minLength: 10, maxLength: 10, placeholder: '9171234567' },
  { iso: 'PK', name: 'Pakistan', flag: '🇵🇰', dialCode: '+92', minLength: 10, maxLength: 10, placeholder: '3001234567' },
  { iso: 'PL', name: 'Poland', flag: '🇵🇱', dialCode: '+48', minLength: 9, maxLength: 9, placeholder: '512345678' },
  { iso: 'PT', name: 'Portugal', flag: '🇵🇹', dialCode: '+351', minLength: 9, maxLength: 9, placeholder: '912345678' },
  { iso: 'QA', name: 'Qatar', flag: '🇶🇦', dialCode: '+974', minLength: 8, maxLength: 8, placeholder: '33123456' },
  { iso: 'RU', name: 'Russia', flag: '🇷🇺', dialCode: '+7', minLength: 10, maxLength: 10, placeholder: '9123456789' },
  { iso: 'SA', name: 'Saudi Arabia', flag: '🇸🇦', dialCode: '+966', minLength: 9, maxLength: 9, placeholder: '501234567' },
  { iso: 'SE', name: 'Sweden', flag: '🇸🇪', dialCode: '+46', minLength: 9, maxLength: 9, placeholder: '701234567' },
  { iso: 'SG', name: 'Singapore', flag: '🇸🇬', dialCode: '+65', minLength: 8, maxLength: 8, placeholder: '81234567' },
  { iso: 'TH', name: 'Thailand', flag: '🇹🇭', dialCode: '+66', minLength: 9, maxLength: 9, placeholder: '812345678' },
  { iso: 'TR', name: 'Turkey', flag: '🇹🇷', dialCode: '+90', minLength: 10, maxLength: 10, placeholder: '5012345678' },
  { iso: 'TW', name: 'Taiwan', flag: '🇹🇼', dialCode: '+886', minLength: 9, maxLength: 9, placeholder: '912345678' },
  { iso: 'UA', name: 'Ukraine', flag: '🇺🇦', dialCode: '+380', minLength: 9, maxLength: 9, placeholder: '501234567' },
  { iso: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', dialCode: '+971', minLength: 9, maxLength: 9, placeholder: '501234567' },
  { iso: 'VN', name: 'Vietnam', flag: '🇻🇳', dialCode: '+84', minLength: 9, maxLength: 10, placeholder: '912345678' },
  { iso: 'ZA', name: 'South Africa', flag: '🇿🇦', dialCode: '+27', minLength: 9, maxLength: 9, placeholder: '821234567' },
]

export function getCountryByIso(iso: string): CountryPhoneRule {
  return (
    COUNTRY_PHONE_RULES.find((c) => c.iso === iso) ||
    COUNTRY_PHONE_RULES.find((c) => c.iso === DEFAULT_COUNTRY_ISO)!
  )
}

export function formatPhoneLengthLabel(country: CountryPhoneRule): string {
  return country.minLength === country.maxLength
    ? `${country.minLength} digits`
    : `${country.minLength}–${country.maxLength} digits`
}

export function sanitizeNationalNumber(value: string, country: CountryPhoneRule): string {
  return value.replace(/\D/g, '').slice(0, country.maxLength)
}

export function validateNationalPhoneNumber(value: string, country: CountryPhoneRule): string {
  const digits = value.replace(/\D/g, '')
  if (!digits) return 'Mobile number is required'
  if (digits.length < country.minLength || digits.length > country.maxLength) {
    return `Enter a valid ${country.name} mobile number (${formatPhoneLengthLabel(country)})`
  }
  return ''
}

export function formatE164Phone(value: string, country: CountryPhoneRule): string {
  const digits = sanitizeNationalNumber(value, country)
  return `${country.dialCode}${digits}`
}
