import { describe, it, expect } from 'vitest'
import {
  formatDuration,
  formatDurationShort,
  formatNumber,
  formatPrice,
  calculateProgress,
  getInitials,
  slugify,
  truncate,
  debounce,
  throttle,
  generateId,
  parseQueryString,
  buildQueryString,
  isValidUrl,
  safeRedirectPath,
} from '../lib/utils'

describe('Utility Functions', () => {
  describe('formatDuration', () => {
    it('formats seconds correctly', () => {
      expect(formatDuration(0)).toBe('0:00')
      expect(formatDuration(30)).toBe('0:30')
      expect(formatDuration(90)).toBe('1:30')
      expect(formatDuration(3600)).toBe('1:00:00')
      expect(formatDuration(3661)).toBe('1:01:01')
      expect(formatDuration(7325)).toBe('2:02:05')
      expect(formatDuration(12.987)).toBe('0:12')
    })
  })

  describe('formatDurationShort', () => {
    it('formats seconds in short format', () => {
      expect(formatDurationShort(0)).toBe('0m')
      expect(formatDurationShort(30)).toBe('0m')
      expect(formatDurationShort(90)).toBe('1m')
      expect(formatDurationShort(3600)).toBe('1h 0m')
      expect(formatDurationShort(3661)).toBe('1h 1m')
      expect(formatDurationShort(7325)).toBe('2h 2m')
    })
  })

  describe('formatNumber', () => {
    it('formats numbers with K/M suffixes', () => {
      expect(formatNumber(0)).toBe('0')
      expect(formatNumber(500)).toBe('500')
      expect(formatNumber(999)).toBe('999')
      expect(formatNumber(1000)).toBe('1K')
      expect(formatNumber(1500)).toBe('1.5K')
      expect(formatNumber(999999)).toBe('1000K')
      expect(formatNumber(1000000)).toBe('1M')
      expect(formatNumber(1500000)).toBe('1.5M')
    })
  })

  describe('formatPrice', () => {
    it('formats price in INR by default and preserves decimals when fractional', () => {
      expect(formatPrice(0)).toBe('₹0')
      expect(formatPrice(99)).toBe('₹99')
      expect(formatPrice(999)).toBe('₹999')
      expect(formatPrice(29.99, 'USD')).toBe('$29.99')
      expect(formatPrice(249, 'USD')).toBe('$249')
      expect(formatPrice(249, 'EUR')).toBe('€249')
    })
  })

  describe('calculateProgress', () => {
    it('calculates progress percentage', () => {
      expect(calculateProgress(0, 10)).toBe(0)
      expect(calculateProgress(5, 10)).toBe(50)
      expect(calculateProgress(10, 10)).toBe(100)
      expect(calculateProgress(11, 10)).toBe(100)
      expect(calculateProgress(0, 0)).toBe(0)
    })
  })

  describe('getInitials', () => {
    it('extracts initials from name', () => {
      expect(getInitials('John Doe')).toBe('JD')
      expect(getInitials('john doe')).toBe('JD')
      expect(getInitials('John')).toBe('J')
      expect(getInitials('John Michael Doe')).toBe('JM')
      expect(getInitials('')).toBe('')
    })
  })

  describe('slugify', () => {
    it('creates URL-friendly slugs', () => {
      expect(slugify('Hello World')).toBe('hello-world')
      expect(slugify('Hello  World')).toBe('hello-world')
      expect(slugify('Hello_World')).toBe('hello-world')
      expect(slugify('Hello-World')).toBe('hello-world')
      expect(slugify('Hello@World!')).toBe('helloworld')
      expect(slugify('  Hello World  ')).toBe('hello-world')
    })
  })

  describe('truncate', () => {
    it('truncates text with ellipsis', () => {
      expect(truncate('Hello World', 8)).toBe('Hello...')
      expect(truncate('Hello World', 11)).toBe('Hello World')
      expect(truncate('Hello World', 20)).toBe('Hello World')
    })
  })

  describe('parseQueryString', () => {
    it('parses query string to object', () => {
      expect(parseQueryString('a=1&b=2')).toEqual({ a: '1', b: '2' })
      expect(parseQueryString('')).toEqual({})
      expect(parseQueryString('a=1&a=2')).toEqual({ a: '2' })
    })
  })

  describe('buildQueryString', () => {
    it('builds query string from object', () => {
      expect(buildQueryString({ a: 1, b: 'hello' })).toBe('a=1&b=hello')
      expect(buildQueryString({ a: 1, b: '' })).toBe('a=1')
      expect(buildQueryString({ a: 1, b: null })).toBe('a=1')
      expect(buildQueryString({ a: 1, b: undefined })).toBe('a=1')
    })
  })

  describe('isValidUrl', () => {
    it('validates URLs', () => {
      expect(isValidUrl('https://example.com')).toBe(true)
      expect(isValidUrl('http://localhost:3000')).toBe(true)
      expect(isValidUrl('not-a-url')).toBe(false)
      expect(isValidUrl('')).toBe(false)
    })
  })

  describe('generateId', () => {
    it('generates unique IDs', () => {
      const id1 = generateId()
      const id2 = generateId()
      expect(id1).not.toBe(id2)
      expect(id1).toMatch(/^\d+-[a-z0-9]+$/)
    })
  })

  describe('debounce', () => {
    it('delays function execution', async () => {
      const fn = vi.fn()
      const debounced = debounce(fn, 100)

      debounced()
      debounced()
      debounced()

      expect(fn).not.toHaveBeenCalled()

      await new Promise((resolve) => setTimeout(resolve, 150))

      expect(fn).toHaveBeenCalledTimes(1)
    })
  })

  describe('throttle', () => {
    it('limits function execution rate', async () => {
      const fn = vi.fn()
      const throttled = throttle(fn, 100)

      throttled()
      throttled()
      throttled()

      expect(fn).toHaveBeenCalledTimes(1)

      await new Promise((resolve) => setTimeout(resolve, 150))

      throttled()
      expect(fn).toHaveBeenCalledTimes(2)
    })
  })

  describe('safeRedirectPath', () => {
    it('allows only safe internal paths and rejects open redirects', () => {
      expect(safeRedirectPath('/courses/python')).toBe('/courses/python')
      expect(safeRedirectPath('/pricing?tab=annual')).toBe('/pricing?tab=annual')
      expect(safeRedirectPath('https://evil.com')).toBe('/dashboard')
      expect(safeRedirectPath('//evil.com')).toBe('/dashboard')
      expect(safeRedirectPath('/\\evil.com')).toBe('/dashboard')
      expect(safeRedirectPath('')).toBe('/dashboard')
      expect(safeRedirectPath(null, '/courses')).toBe('/courses')
    })
  })
})
