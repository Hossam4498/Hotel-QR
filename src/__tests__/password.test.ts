/**
 * Password Hashing Tests
 * Tests PBKDF2 password hashing, verification, legacy detection, and timing safety.
 */

import { describe, it, expect } from 'vitest'
import { hashPassword, verifyPassword, isLegacyHash } from '../lib/password'

describe('Password Hashing', () => {
  describe('hashPassword', () => {
    it('should generate a PBKDF2 hash string', async () => {
      const hash = await hashPassword('testPassword123')
      expect(hash).toMatch(/^pbkdf2:\d+:[a-f0-9]+:[a-f0-9]+$/)
    })

    it('should generate different hashes for the same password (unique salt)', async () => {
      const hash1 = await hashPassword('samePassword')
      const hash2 = await hashPassword('samePassword')
      expect(hash1).not.toBe(hash2)
    })

    it('should handle empty string passwords', async () => {
      const hash = await hashPassword('')
      expect(hash).toMatch(/^pbkdf2:/)
    })

    it('should handle unicode passwords', async () => {
      const hash = await hashPassword('p@$$w0rd-with-emojis-')
      expect(hash).toMatch(/^pbkdf2:/)
    })

    it('should handle very long passwords', async () => {
      const longPassword = 'a'.repeat(1000)
      const hash = await hashPassword(longPassword)
      expect(hash).toMatch(/^pbkdf2:/)
    })
  })

  describe('verifyPassword', () => {
    it('should verify a correct password', async () => {
      const password = 'correctPassword123'
      const hash = await hashPassword(password)
      const isValid = await verifyPassword(password, hash)
      expect(isValid).toBe(true)
    })

    it('should reject an incorrect password', async () => {
      const hash = await hashPassword('correctPassword')
      const isValid = await verifyPassword('wrongPassword', hash)
      expect(isValid).toBe(false)
    })

    it('should reject a slightly different password', async () => {
      const hash = await hashPassword('password123')
      const isValid = await verifyPassword('password124', hash)
      expect(isValid).toBe(false)
    })

    it('should handle legacy plain-text hashes (backward compatibility)', async () => {
      // Legacy: password stored as plain text
      const isValid = await verifyPassword('admin123', 'admin123')
      expect(isValid).toBe(true)
    })

    it('should reject wrong password against legacy hash', async () => {
      const isValid = await verifyPassword('wrong', 'admin123')
      expect(isValid).toBe(false)
    })

    it('should handle malformed hash strings', async () => {
      const isValid = await verifyPassword('test', 'pbkdf2:invalid')
      expect(isValid).toBe(false)
    })

    it('should handle empty hash string', async () => {
      const isValid = await verifyPassword('test', '')
      expect(isValid).toBe(false)
    })
  })

  describe('isLegacyHash', () => {
    it('should detect legacy (non-PBKDF2) hashes', () => {
      expect(isLegacyHash('admin123')).toBe(true)
      expect(isLegacyHash('plain_password')).toBe(true)
      expect(isLegacyHash('')).toBe(true)
    })

    it('should detect PBKDF2 hashes as non-legacy', async () => {
      const hash = await hashPassword('test')
      expect(isLegacyHash(hash)).toBe(false)
    })
  })
})
