/**
 * JWT Token Utilities for GuestConnect.
 * Uses Web Crypto API (native in Cloudflare Workers) for HMAC-SHA256 signing.
 * No external JWT library needed - runs on the edge.
 */

import type { JWTPayload, TokenPair } from '../types'

const ACCESS_TOKEN_EXPIRY = 60 * 60          // 1 hour
const REFRESH_TOKEN_EXPIRY = 60 * 60 * 24 * 7  // 7 days

// Default secret (MUST be overridden via environment variable in production)
const DEFAULT_SECRET = 'guestconnect-jwt-change-in-production-2026'

/**
 * Base64url encode
 */
function base64urlEncode(data: string): string {
  return btoa(data)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/**
 * Base64url decode
 */
function base64urlDecode(data: string): string {
  const padded = data + '='.repeat((4 - (data.length % 4)) % 4)
  return atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
}

/**
 * Sign data using HMAC-SHA256
 */
async function hmacSign(data: string, secret: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )

  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(data)
  )

  return base64urlEncode(String.fromCharCode(...new Uint8Array(signature)))
}

/**
 * Create a JWT token
 */
export async function createToken(
  payload: Omit<JWTPayload, 'iat' | 'exp'>,
  secret?: string,
  expiresIn?: number
): Promise<string> {
  const jwtSecret = secret || DEFAULT_SECRET
  const exp = Math.floor(Date.now() / 1000) + (expiresIn || ACCESS_TOKEN_EXPIRY)

  const header = base64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = base64urlEncode(JSON.stringify({
    ...payload,
    iat: Math.floor(Date.now() / 1000),
    exp,
  }))

  const signature = await hmacSign(`${header}.${body}`, jwtSecret)
  return `${header}.${body}.${signature}`
}

/**
 * Verify and decode a JWT token
 */
export async function verifyToken(
  token: string,
  secret?: string
): Promise<JWTPayload | null> {
  try {
    const jwtSecret = secret || DEFAULT_SECRET
    const parts = token.split('.')

    if (parts.length !== 3) return null

    const [header, body, signature] = parts

    // Verify signature
    const expectedSignature = await hmacSign(`${header}.${body}`, jwtSecret)
    if (signature !== expectedSignature) return null

    // Decode payload
    const payload: JWTPayload = JSON.parse(base64urlDecode(body))

    // Check expiration
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null
    }

    return payload
  } catch {
    return null
  }
}

/**
 * Generate an access + refresh token pair
 */
export async function generateTokenPair(
  userId: number,
  email: string,
  role: string,
  propertyId?: number,
  secret?: string
): Promise<TokenPair> {
  const jwtSecret = secret || DEFAULT_SECRET

  const accessToken = await createToken(
    { sub: userId, email, role, pid: propertyId, type: 'access' },
    jwtSecret,
    ACCESS_TOKEN_EXPIRY
  )

  const refreshToken = await createToken(
    { sub: userId, email, role, pid: propertyId, type: 'refresh' },
    jwtSecret,
    REFRESH_TOKEN_EXPIRY
  )

  return {
    accessToken,
    refreshToken,
    expiresIn: ACCESS_TOKEN_EXPIRY,
  }
}

/**
 * Extract token from Authorization header
 */
export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) return null
  const match = authHeader.match(/^Bearer\s+(.+)$/i)
  return match ? match[1] : null
}
