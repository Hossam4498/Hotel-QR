/**
 * Security Middleware
 * Adds security headers, CSRF protection, and other hardening measures.
 */

import type { Context, Next } from 'hono'
import { ForbiddenError } from './errorHandler'

// ============================================
// SECURITY HEADERS
// ============================================

/**
 * Add security headers to all responses.
 * Implements OWASP recommended headers.
 */
export async function securityHeaders(c: Context, next: Next): Promise<void> {
  await next()

  // Prevent MIME type sniffing
  c.header('X-Content-Type-Options', 'nosniff')

  // Prevent clickjacking
  c.header('X-Frame-Options', 'SAMEORIGIN')

  // XSS protection (legacy browsers)
  c.header('X-XSS-Protection', '1; mode=block')

  // Referrer policy
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin')

  // Permissions policy (restrict browser features)
  c.header('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)')

  // Content Security Policy (strict but practical)
  if (c.req.path.startsWith('/api/')) {
    c.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  }

  // Strict Transport Security (HTTPS enforcement)
  c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')

  // Remove server header
  c.header('Server', '')
}

// ============================================
// CSRF PROTECTION
// ============================================

// CSRF token store (per-worker; in production use KV/Durable Objects)
const csrfTokens = new Map<string, { token: string; createdAt: number }>()

/**
 * Generate a CSRF token for the client.
 * GET /api/csrf-token returns a token that must be sent in X-CSRF-Token header.
 */
export function generateCsrfToken(): string {
  const token = crypto.randomUUID()
  const sessionKey = crypto.randomUUID().slice(0, 8)

  csrfTokens.set(sessionKey, { token, createdAt: Date.now() })

  // Clean old tokens (keep max 10000)
  if (csrfTokens.size > 10000) {
    const oldestKeys = [...csrfTokens.entries()]
      .sort((a, b) => a[1].createdAt - b[1].createdAt)
      .slice(0, 5000)
    for (const [key] of oldestKeys) {
      csrfTokens.delete(key)
    }
  }

  return `${sessionKey}:${token}`
}

/**
 * Verify a CSRF token from the X-CSRF-Token header.
 */
export function verifyCsrfToken(tokenHeader: string | undefined): boolean {
  if (!tokenHeader) return false

  const parts = tokenHeader.split(':')
  if (parts.length !== 2) return false

  const [sessionKey, token] = parts
  const stored = csrfTokens.get(sessionKey)

  if (!stored) return false

  // Token expires after 2 hours
  if (Date.now() - stored.createdAt > 2 * 60 * 60 * 1000) {
    csrfTokens.delete(sessionKey)
    return false
  }

  return stored.token === token
}

/**
 * CSRF protection middleware for state-changing operations.
 * Checks X-CSRF-Token header on POST/PUT/PATCH/DELETE requests.
 * Skips CSRF for:
 *  - Login endpoints (no prior session)
 *  - Public guest endpoints (QR code entry)
 *  - Requests with valid Bearer tokens (API clients)
 */
export async function csrfProtection(c: Context, next: Next): Promise<void> {
  const method = c.req.method

  // Only check state-changing methods
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    await next()
    return
  }

  // Skip CSRF for certain paths (login, public guest, webhooks)
  const skipPaths = [
    '/api/auth/',
    '/api/admin/login',
    '/api/vendor/login',
    '/api/superadmin/login',
    '/api/bookings',
    '/api/callback-request',
    '/api/guest/',
    '/api/feedback',
    '/api/beach/bookings',
    '/api/restaurant/reservations',
    '/api/v2/',  // v2 uses JWT tokens
  ]

  if (skipPaths.some(p => c.req.path.startsWith(p))) {
    await next()
    return
  }

  // Skip if Bearer token is present (API clients authenticate differently)
  const authHeader = c.req.header('Authorization')
  if (authHeader?.startsWith('Bearer ')) {
    await next()
    return
  }

  // Check CSRF token
  const csrfToken = c.req.header('X-CSRF-Token')
  if (!verifyCsrfToken(csrfToken)) {
    throw new ForbiddenError('Invalid or missing CSRF token')
  }

  await next()
}

// ============================================
// ACCOUNT LOCKOUT HELPERS
// ============================================

/**
 * Check if an account is locked and if the lockout has expired.
 * Lockout duration: 30 minutes after 5 failed attempts.
 */
export function isAccountLocked(failedAttempts: number, lastFailedLogin: string | null): {
  locked: boolean
  remainingMinutes: number
} {
  const LOCKOUT_THRESHOLD = 5
  const LOCKOUT_DURATION_MS = 30 * 60 * 1000 // 30 minutes

  if (failedAttempts < LOCKOUT_THRESHOLD) {
    return { locked: false, remainingMinutes: 0 }
  }

  if (!lastFailedLogin) {
    return { locked: true, remainingMinutes: 30 }
  }

  const lockoutExpiry = new Date(lastFailedLogin).getTime() + LOCKOUT_DURATION_MS
  const now = Date.now()

  if (now >= lockoutExpiry) {
    // Lockout expired
    return { locked: false, remainingMinutes: 0 }
  }

  const remaining = Math.ceil((lockoutExpiry - now) / 60000)
  return { locked: true, remainingMinutes: remaining }
}

// Periodic CSRF token cleanup (every 10 minutes)
setInterval(() => {
  const now = Date.now()
  const TWO_HOURS = 2 * 60 * 60 * 1000
  for (const [key, entry] of csrfTokens.entries()) {
    if (now - entry.createdAt > TWO_HOURS) {
      csrfTokens.delete(key)
    }
  }
}, 10 * 60 * 1000)
