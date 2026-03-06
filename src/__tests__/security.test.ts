/**
 * Security Middleware Tests
 * Tests CSRF token generation/verification, account lockout, and security headers.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { generateCsrfToken, verifyCsrfToken, isAccountLocked } from '../middleware/security'

describe('CSRF Protection', () => {
  describe('generateCsrfToken', () => {
    it('should generate a token with session:token format', () => {
      const token = generateCsrfToken()
      expect(token).toBeTruthy()
      expect(token.split(':')).toHaveLength(2)
    })

    it('should generate unique tokens each time', () => {
      const token1 = generateCsrfToken()
      const token2 = generateCsrfToken()
      expect(token1).not.toBe(token2)
    })
  })

  describe('verifyCsrfToken', () => {
    it('should verify a valid token', () => {
      const token = generateCsrfToken()
      expect(verifyCsrfToken(token)).toBe(true)
    })

    it('should reject undefined token', () => {
      expect(verifyCsrfToken(undefined)).toBe(false)
    })

    it('should reject empty token', () => {
      expect(verifyCsrfToken('')).toBe(false)
    })

    it('should reject malformed token', () => {
      expect(verifyCsrfToken('no-colon-here')).toBe(false)
    })

    it('should reject token with wrong session key', () => {
      expect(verifyCsrfToken('fake-session:fake-token')).toBe(false)
    })

    it('should reject tampered token value', () => {
      const token = generateCsrfToken()
      const [sessionKey] = token.split(':')
      expect(verifyCsrfToken(`${sessionKey}:tampered-value`)).toBe(false)
    })

    it('should accept token multiple times (not single-use)', () => {
      const token = generateCsrfToken()
      expect(verifyCsrfToken(token)).toBe(true)
      expect(verifyCsrfToken(token)).toBe(true)
    })
  })
})

describe('Account Lockout', () => {
  describe('isAccountLocked', () => {
    it('should not lock account with < 5 failed attempts', () => {
      expect(isAccountLocked(0, null).locked).toBe(false)
      expect(isAccountLocked(1, null).locked).toBe(false)
      expect(isAccountLocked(4, null).locked).toBe(false)
    })

    it('should lock account at 5 failed attempts', () => {
      const result = isAccountLocked(5, new Date().toISOString())
      expect(result.locked).toBe(true)
      expect(result.remainingMinutes).toBeGreaterThan(0)
    })

    it('should lock account with > 5 failed attempts', () => {
      const result = isAccountLocked(10, new Date().toISOString())
      expect(result.locked).toBe(true)
    })

    it('should unlock after 30 minutes', () => {
      const thirtyOneMinutesAgo = new Date(Date.now() - 31 * 60 * 1000).toISOString()
      const result = isAccountLocked(5, thirtyOneMinutesAgo)
      expect(result.locked).toBe(false)
      expect(result.remainingMinutes).toBe(0)
    })

    it('should remain locked within 30 minutes', () => {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString()
      const result = isAccountLocked(5, tenMinutesAgo)
      expect(result.locked).toBe(true)
      expect(result.remainingMinutes).toBeGreaterThan(0)
      expect(result.remainingMinutes).toBeLessThanOrEqual(20)
    })

    it('should handle null lastFailedLogin with 5+ attempts', () => {
      const result = isAccountLocked(5, null)
      expect(result.locked).toBe(true)
      expect(result.remainingMinutes).toBe(30)
    })
  })
})
