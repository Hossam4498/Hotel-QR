/**
 * JWT Token Tests
 * Tests token creation, verification, expiration, and pair generation.
 */

import { describe, it, expect } from 'vitest'
import { createToken, verifyToken, generateTokenPair, extractBearerToken } from '../lib/jwt'

const TEST_SECRET = 'test-secret-key-for-unit-tests-only'

describe('JWT Tokens', () => {
  describe('createToken', () => {
    it('should create a valid JWT token string', async () => {
      const token = await createToken(
        { sub: 1, email: 'test@example.com', role: 'admin', type: 'access' },
        TEST_SECRET
      )
      expect(token).toBeTruthy()
      expect(token.split('.')).toHaveLength(3) // header.payload.signature
    })

    it('should include the correct payload', async () => {
      const token = await createToken(
        { sub: 42, email: 'user@test.com', role: 'staff', type: 'access' },
        TEST_SECRET
      )
      const payload = await verifyToken(token, TEST_SECRET)
      expect(payload).not.toBeNull()
      expect(payload!.sub).toBe(42)
      expect(payload!.email).toBe('user@test.com')
      expect(payload!.role).toBe('staff')
      expect(payload!.type).toBe('access')
    })

    it('should set iat and exp fields', async () => {
      const token = await createToken(
        { sub: 1, email: 'test@test.com', role: 'admin', type: 'access' },
        TEST_SECRET,
        3600
      )
      const payload = await verifyToken(token, TEST_SECRET)
      expect(payload!.iat).toBeDefined()
      expect(payload!.exp).toBeDefined()
      expect(payload!.exp).toBeGreaterThan(payload!.iat)
    })
  })

  describe('verifyToken', () => {
    it('should verify a valid token', async () => {
      const token = await createToken(
        { sub: 1, email: 'test@test.com', role: 'admin', type: 'access' },
        TEST_SECRET
      )
      const payload = await verifyToken(token, TEST_SECRET)
      expect(payload).not.toBeNull()
      expect(payload!.sub).toBe(1)
    })

    it('should reject a token with wrong secret', async () => {
      const token = await createToken(
        { sub: 1, email: 'test@test.com', role: 'admin', type: 'access' },
        TEST_SECRET
      )
      const payload = await verifyToken(token, 'wrong-secret')
      expect(payload).toBeNull()
    })

    it('should reject an expired token', async () => {
      const token = await createToken(
        { sub: 1, email: 'test@test.com', role: 'admin', type: 'access' },
        TEST_SECRET,
        -1 // already expired
      )
      const payload = await verifyToken(token, TEST_SECRET)
      expect(payload).toBeNull()
    })

    it('should reject a malformed token', async () => {
      expect(await verifyToken('not.a.jwt', TEST_SECRET)).toBeNull()
      expect(await verifyToken('', TEST_SECRET)).toBeNull()
      expect(await verifyToken('single-part', TEST_SECRET)).toBeNull()
    })

    it('should reject a tampered payload', async () => {
      const token = await createToken(
        { sub: 1, email: 'test@test.com', role: 'admin', type: 'access' },
        TEST_SECRET
      )
      // Tamper with the payload
      const parts = token.split('.')
      parts[1] = btoa(JSON.stringify({ sub: 999, email: 'hacker@evil.com', role: 'superadmin', type: 'access', iat: Date.now(), exp: Date.now() + 99999 }))
        .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
      const tampered = parts.join('.')
      const payload = await verifyToken(tampered, TEST_SECRET)
      expect(payload).toBeNull()
    })
  })

  describe('generateTokenPair', () => {
    it('should generate both access and refresh tokens', async () => {
      const pair = await generateTokenPair(1, 'test@test.com', 'admin', 1, TEST_SECRET)
      expect(pair.accessToken).toBeTruthy()
      expect(pair.refreshToken).toBeTruthy()
      expect(pair.expiresIn).toBeGreaterThan(0)
    })

    it('should generate different access and refresh tokens', async () => {
      const pair = await generateTokenPair(1, 'test@test.com', 'admin', 1, TEST_SECRET)
      expect(pair.accessToken).not.toBe(pair.refreshToken)
    })

    it('should set correct token types', async () => {
      const pair = await generateTokenPair(1, 'test@test.com', 'admin', 1, TEST_SECRET)
      const access = await verifyToken(pair.accessToken, TEST_SECRET)
      const refresh = await verifyToken(pair.refreshToken, TEST_SECRET)
      expect(access!.type).toBe('access')
      expect(refresh!.type).toBe('refresh')
    })

    it('should include property_id when provided', async () => {
      const pair = await generateTokenPair(1, 'test@test.com', 'admin', 42, TEST_SECRET)
      const payload = await verifyToken(pair.accessToken, TEST_SECRET)
      expect(payload!.pid).toBe(42)
    })

    it('should work without property_id', async () => {
      const pair = await generateTokenPair(1, 'test@test.com', 'vendor', undefined, TEST_SECRET)
      const payload = await verifyToken(pair.accessToken, TEST_SECRET)
      expect(payload!.pid).toBeUndefined()
    })
  })

  describe('extractBearerToken', () => {
    it('should extract token from Bearer header', () => {
      expect(extractBearerToken('Bearer abc123')).toBe('abc123')
      expect(extractBearerToken('Bearer eyJhbGciOi.payload.signature')).toBe('eyJhbGciOi.payload.signature')
    })

    it('should return null for non-Bearer headers', () => {
      expect(extractBearerToken('Basic abc123')).toBeNull()
      expect(extractBearerToken('Token abc123')).toBeNull()
    })

    it('should return null for empty/undefined headers', () => {
      expect(extractBearerToken(undefined)).toBeNull()
      expect(extractBearerToken('')).toBeNull()
    })

    it('should be case-insensitive for Bearer prefix', () => {
      expect(extractBearerToken('bearer token123')).toBe('token123')
      expect(extractBearerToken('BEARER token123')).toBe('token123')
    })
  })
})
