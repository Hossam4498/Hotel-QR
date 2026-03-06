/**
 * Authentication & Authorization Middleware.
 * Provides JWT-based auth, role checking, permission verification, and rate limiting.
 */

import type { Context, Next } from 'hono'
import { verifyToken, extractBearerToken } from '../lib/jwt'
import { UnauthorizedError, ForbiddenError, RateLimitError } from './errorHandler'
import { Logger } from '../lib/logger'

// ============================================
// JWT AUTHENTICATION MIDDLEWARE
// ============================================

/**
 * Authenticate requests using JWT Bearer token.
 * Sets userId, email, role, and propertyId on the context.
 * Falls back to legacy X-User-ID header for backward compatibility.
 */
export async function authenticate(c: Context, next: Next): Promise<void> {
  const authHeader = c.req.header('Authorization')
  const token = extractBearerToken(authHeader)

  if (token) {
    // JWT auth path
    const jwtSecret = (c.env as any)?.JWT_SECRET || undefined
    const payload = await verifyToken(token, jwtSecret)

    if (!payload) {
      throw new UnauthorizedError('Invalid or expired token')
    }

    if (payload.type !== 'access') {
      throw new UnauthorizedError('Invalid token type')
    }

    c.set('userId', payload.sub)
    c.set('propertyId', payload.pid)
    await next()
    return
  }

  // Legacy auth: X-User-ID header (backward compatibility)
  const legacyUserId = c.req.header('X-User-ID')
  if (legacyUserId) {
    const userId = parseInt(legacyUserId)
    if (isNaN(userId) || userId <= 0) {
      throw new UnauthorizedError('Invalid user ID')
    }
    c.set('userId', userId)

    const propertyId = c.req.header('X-Property-ID')
    if (propertyId) {
      c.set('propertyId', parseInt(propertyId))
    }

    await next()
    return
  }

  throw new UnauthorizedError('Missing authentication credentials')
}

/**
 * Optional authentication - doesn't fail if no token present
 */
export async function optionalAuth(c: Context, next: Next): Promise<void> {
  const authHeader = c.req.header('Authorization')
  const token = extractBearerToken(authHeader)

  if (token) {
    const jwtSecret = (c.env as any)?.JWT_SECRET || undefined
    const payload = await verifyToken(token, jwtSecret)
    if (payload && payload.type === 'access') {
      c.set('userId', payload.sub)
      c.set('propertyId', payload.pid)
    }
  } else {
    // Legacy fallback
    const legacyUserId = c.req.header('X-User-ID')
    if (legacyUserId) {
      const userId = parseInt(legacyUserId)
      if (!isNaN(userId) && userId > 0) {
        c.set('userId', userId)
      }
    }
    const propertyId = c.req.header('X-Property-ID')
    if (propertyId) {
      c.set('propertyId', parseInt(propertyId))
    }
  }

  await next()
}

// ============================================
// PERMISSION MIDDLEWARE
// ============================================

/**
 * Get user's combined permissions from role + direct overrides
 */
export async function getUserPermissions(DB: D1Database, userId: number): Promise<string[]> {
  try {
    const result = await DB.prepare(`
      SELECT DISTINCT p.permission_key
      FROM permissions p
      WHERE p.permission_id IN (
        SELECT rp.permission_id
        FROM users u
        JOIN roles r ON u.role_id = r.role_id
        JOIN role_permissions rp ON r.role_id = rp.role_id
        WHERE u.user_id = ?
        UNION
        SELECT up.permission_id
        FROM user_permissions up
        WHERE up.user_id = ? AND up.is_granted = 1
      )
    `).bind(userId, userId).all()

    return result.results.map((row: any) => row.permission_key)
  } catch {
    return []
  }
}

/**
 * Check if user has a specific permission
 */
export async function checkPermission(DB: D1Database, userId: number, requiredPermission: string): Promise<boolean> {
  const permissions = await getUserPermissions(DB, userId)
  return permissions.includes(requiredPermission)
}

/**
 * Get user's resource access IDs (restaurant/beach scoping)
 */
export async function getUserResourceAccess(DB: D1Database, userId: number, resourceType: 'restaurant' | 'beach'): Promise<number[]> {
  try {
    const result = await DB.prepare(`
      SELECT resource_id FROM user_resource_access WHERE user_id = ? AND resource_type = ?
    `).bind(userId, resourceType).all()
    return result.results.map((row: any) => row.resource_id)
  } catch {
    return []
  }
}

/**
 * Middleware factory: Require specific permission
 */
export function requirePermission(permissionSlug: string) {
  return async (c: Context, next: Next): Promise<void> => {
    const userId = c.get('userId') || parseInt(c.req.header('X-User-ID') || '0')
    const DB = (c.env as any).DB as D1Database

    if (!userId || userId === 0) {
      throw new UnauthorizedError('Authentication required')
    }

    const hasPermission = await checkPermission(DB, userId, permissionSlug)

    if (!hasPermission) {
      const logger = new Logger({ requestId: c.get('requestId') })
      logger.warn(`Permission denied: ${permissionSlug}`, { userId, permissionSlug })
      throw new ForbiddenError(`Insufficient permissions for: ${permissionSlug}`)
    }

    await next()
  }
}

/**
 * Middleware factory: Require resource access (restaurant/beach scoping)
 */
export function requireResourceAccess(resourceType: 'restaurant' | 'beach') {
  return async (c: Context, next: Next): Promise<void> => {
    const userId = c.get('userId') || parseInt(c.req.header('X-User-ID') || '0')
    const DB = (c.env as any).DB as D1Database
    const resourceId = parseInt(c.req.param('offering_id') || c.req.param('beach_id') || '0')

    if (!userId || !resourceId) {
      throw new UnauthorizedError('Authentication required')
    }

    const allowedResources = await getUserResourceAccess(DB, userId, resourceType)

    // If no restrictions defined, allow access to all
    if (allowedResources.length === 0) {
      await next()
      return
    }

    if (!allowedResources.includes(resourceId)) {
      throw new ForbiddenError('No access to this resource')
    }

    await next()
  }
}

/**
 * Get authenticated user's property_id from context or header
 */
export function getAuthenticatedPropertyId(c: Context): number | null {
  const fromContext = c.get('propertyId')
  if (fromContext) return fromContext

  const fromHeader = c.req.header('X-Property-ID')
  return fromHeader ? parseInt(fromHeader) : null
}

/**
 * Check if property has access to a subscription feature
 */
export async function hasFeatureAccess(DB: D1Database, property_id: number, feature_key: string): Promise<boolean> {
  try {
    const subscription = await DB.prepare(`
      SELECT ps.*, sp.plan_id
      FROM property_subscriptions ps
      JOIN subscription_plans sp ON ps.plan_id = sp.plan_id
      WHERE ps.property_id = ? AND ps.status = 'active'
      ORDER BY ps.created_at DESC LIMIT 1
    `).bind(property_id).first()

    if (!subscription) return false

    const override = await DB.prepare(`
      SELECT is_enabled FROM property_feature_overrides pfo
      JOIN feature_flags ff ON pfo.feature_id = ff.feature_id
      WHERE pfo.property_id = ? AND ff.feature_key = ?
        AND (pfo.expires_at IS NULL OR pfo.expires_at > datetime('now'))
    `).bind(property_id, feature_key).first() as any

    if (override) return override.is_enabled === 1

    const planFeature = await DB.prepare(`
      SELECT pf.is_included FROM plan_features pf
      JOIN feature_flags ff ON pf.feature_id = ff.feature_id
      WHERE pf.plan_id = ? AND ff.feature_key = ? AND pf.is_included = 1
    `).bind((subscription as any).plan_id, feature_key).first()

    return !!planFeature
  } catch {
    return false
  }
}

/**
 * Middleware factory: Require subscription feature access
 */
export function requireFeature(feature_key: string) {
  return async (c: Context, next: Next): Promise<void> => {
    const DB = (c.env as any).DB as D1Database
    const property_id = getAuthenticatedPropertyId(c)

    if (!property_id) {
      throw new UnauthorizedError('No property ID found')
    }

    const hasAccess = await hasFeatureAccess(DB, property_id, feature_key)

    if (!hasAccess) {
      throw new ForbiddenError(
        `Your subscription plan does not include "${feature_key}". Please upgrade.`
      )
    }

    await next()
  }
}

// ============================================
// RATE LIMITING MIDDLEWARE
// ============================================

// In-memory rate limit store (per-worker instance)
// In production, use Cloudflare KV or Durable Objects for global rate limiting
const rateLimitStore = new Map<string, { count: number; resetAt: number }>()

/**
 * Rate limiting middleware factory.
 * @param maxRequests Maximum requests per window
 * @param windowMs Time window in milliseconds
 * @param keyFn Function to extract the rate limit key (default: IP address)
 */
export function rateLimit(
  maxRequests: number = 60,
  windowMs: number = 60000,
  keyFn?: (c: Context) => string
) {
  return async (c: Context, next: Next): Promise<void> => {
    const key = keyFn
      ? keyFn(c)
      : c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown'

    const now = Date.now()
    const entry = rateLimitStore.get(key)

    if (entry && entry.resetAt > now) {
      if (entry.count >= maxRequests) {
        c.header('X-RateLimit-Limit', String(maxRequests))
        c.header('X-RateLimit-Remaining', '0')
        c.header('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)))
        c.header('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)))
        throw new RateLimitError()
      }
      entry.count++
    } else {
      rateLimitStore.set(key, { count: 1, resetAt: now + windowMs })
    }

    // Set rate limit headers
    const current = rateLimitStore.get(key)!
    c.header('X-RateLimit-Limit', String(maxRequests))
    c.header('X-RateLimit-Remaining', String(Math.max(0, maxRequests - current.count)))
    c.header('X-RateLimit-Reset', String(Math.ceil(current.resetAt / 1000)))

    await next()
  }
}

/**
 * Strict rate limiter for login/auth endpoints
 * 5 attempts per 15 minutes per IP
 */
export const loginRateLimit = rateLimit(5, 15 * 60 * 1000)

/**
 * Standard API rate limiter
 * 120 requests per minute per IP
 */
export const apiRateLimit = rateLimit(120, 60 * 1000)

// Periodic cleanup of expired rate limit entries (every 5 minutes)
setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetAt <= now) {
      rateLimitStore.delete(key)
    }
  }
}, 5 * 60 * 1000)
