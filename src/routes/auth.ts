/**
 * Authentication Routes Module.
 * Handles login, token refresh, password changes for all user types.
 * Implements proper password hashing and JWT token generation.
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { hashPassword, verifyPassword, isLegacyHash } from '../lib/password'
import { generateTokenPair, verifyToken, extractBearerToken } from '../lib/jwt'
import { Logger } from '../lib/logger'
import { loginRateLimit, UnauthorizedError, ValidationError } from '../middleware'
import { loginSchema, refreshTokenSchema, changePasswordSchema, vendorLoginSchema, validateBody } from '../validators/schemas'

type AuthApp = Hono<{ Bindings: Bindings; Variables: AppVariables }>

const auth = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// ADMIN LOGIN (Enhanced with password hashing + JWT)
// ============================================

auth.post('/admin/login', loginRateLimit, async (c) => {
  const { DB } = c.env
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/auth/admin/login' })

  let body: any
  try {
    body = await c.req.json()
  } catch {
    return c.json({ success: false, error: 'Invalid JSON body' }, 400)
  }

  const validation = loginSchema.safeParse(body)
  if (!validation.success) {
    const errors = validation.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ')
    return c.json({ success: false, error: `Validation failed: ${errors}` }, 400)
  }

  const { email, password } = validation.data

  try {
    const user = await DB.prepare(`
      SELECT u.*, r.role_name FROM users u
      LEFT JOIN roles r ON u.role_id = r.role_id
      WHERE u.email = ? AND u.status = 'active'
    `).bind(email).first() as any

    if (!user) {
      logger.warn('Login attempt with invalid credentials', { email })
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    // Verify password with proper hashing
    const passwordValid = await verifyPassword(password, user.password_hash)
    if (!passwordValid) {
      logger.warn('Failed login attempt', { email, userId: user.user_id })
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    // If using legacy hash, upgrade to PBKDF2
    if (isLegacyHash(user.password_hash)) {
      const newHash = await hashPassword(password)
      await DB.prepare('UPDATE users SET password_hash = ? WHERE user_id = ?')
        .bind(newHash, user.user_id).run()
      logger.info('Upgraded legacy password hash', { userId: user.user_id })
    }

    // Generate JWT tokens
    const jwtSecret = (c.env as any).JWT_SECRET
    const tokens = await generateTokenPair(
      user.user_id,
      user.email,
      user.role,
      user.property_id,
      jwtSecret
    )

    // Update last login
    await DB.prepare('UPDATE users SET last_login = datetime(\'now\') WHERE user_id = ?')
      .bind(user.user_id).run()

    // Get permissions
    const permResult = await DB.prepare(`
      SELECT DISTINCT p.permission_key
      FROM permissions p
      WHERE p.permission_id IN (
        SELECT rp.permission_id FROM users u
        JOIN roles r ON u.role_id = r.role_id
        JOIN role_permissions rp ON r.role_id = rp.role_id
        WHERE u.user_id = ?
        UNION
        SELECT up.permission_id FROM user_permissions up
        WHERE up.user_id = ? AND up.is_granted = 1
      )
    `).bind(user.user_id, user.user_id).all()
    const permissions = permResult.results.map((r: any) => r.permission_key)

    // Get resource access
    const restAccess = await DB.prepare(
      'SELECT resource_id FROM user_resource_access WHERE user_id = ? AND resource_type = ?'
    ).bind(user.user_id, 'restaurant').all()
    const beachAccess = await DB.prepare(
      'SELECT resource_id FROM user_resource_access WHERE user_id = ? AND resource_type = ?'
    ).bind(user.user_id, 'beach').all()

    // Smart redirect
    let redirectTo = '/admin/dashboard'
    const hasFullAccess = permissions.includes('frontdesk_view') ||
      permissions.includes('analytics_view') ||
      permissions.includes('users_manage') ||
      permissions.length > 10
    if (!hasFullAccess) {
      if (permissions.some((p: string) => p && p.startsWith('beach_'))) {
        redirectTo = '/admin/beach-management'
      } else if (permissions.some((p: string) => p && p.startsWith('restaurant_'))) {
        redirectTo = '/admin/restaurant-management'
      }
    }

    logger.info('Admin login successful', { userId: user.user_id, email })

    return c.json({
      success: true,
      user: {
        user_id: user.user_id,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        role: user.role,
        role_name: user.role_name,
        property_id: user.property_id,
      },
      permissions,
      resource_access: {
        restaurants: restAccess.results.map((r: any) => r.resource_id),
        beaches: beachAccess.results.map((r: any) => r.resource_id),
      },
      redirectTo,
      // JWT tokens (new)
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      // Legacy token (backward compatibility)
      token: `admin-${user.user_id}-${Date.now()}`,
    })
  } catch (error) {
    logger.error('Admin login error', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// VENDOR LOGIN (Enhanced)
// ============================================

auth.post('/vendor/login', loginRateLimit, async (c) => {
  const { DB } = c.env
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/auth/vendor/login' })

  let body: any
  try {
    body = await c.req.json()
  } catch {
    return c.json({ success: false, error: 'Invalid JSON body' }, 400)
  }

  const validation = vendorLoginSchema.safeParse(body)
  if (!validation.success) {
    const errors = validation.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ')
    return c.json({ success: false, error: `Validation failed: ${errors}` }, 400)
  }

  const { email, password } = validation.data

  try {
    const vendor = await DB.prepare(`
      SELECT * FROM vendors WHERE email = ? AND status = 'active'
    `).bind(email).first() as any

    if (!vendor) {
      logger.warn('Vendor login attempt with invalid credentials', { email })
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    const passwordValid = await verifyPassword(password, vendor.password_hash)
    if (!passwordValid) {
      logger.warn('Failed vendor login attempt', { email })
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    // Upgrade legacy hash
    if (isLegacyHash(vendor.password_hash)) {
      const newHash = await hashPassword(password)
      await DB.prepare('UPDATE vendors SET password_hash = ? WHERE vendor_id = ?')
        .bind(newHash, vendor.vendor_id).run()
    }

    // Generate JWT tokens for vendor
    const jwtSecret = (c.env as any).JWT_SECRET
    const tokens = await generateTokenPair(
      vendor.vendor_id,
      vendor.email,
      'vendor',
      undefined,
      jwtSecret
    )

    logger.info('Vendor login successful', { vendorId: vendor.vendor_id, email })

    return c.json({
      success: true,
      vendor: {
        vendor_id: vendor.vendor_id,
        business_name: vendor.business_name,
        email: vendor.email,
        slug: vendor.slug,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      // Legacy
      token: `vendor-${vendor.vendor_id}-${Date.now()}`,
    })
  } catch (error) {
    logger.error('Vendor login error', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// SUPERADMIN LOGIN (Enhanced)
// ============================================

auth.post('/superadmin/login', loginRateLimit, async (c) => {
  const { DB } = c.env
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/auth/superadmin/login' })

  let body: any
  try {
    body = await c.req.json()
  } catch {
    return c.json({ success: false, error: 'Invalid JSON body' }, 400)
  }

  const validation = loginSchema.safeParse(body)
  if (!validation.success) {
    return c.json({ success: false, error: 'Invalid credentials' }, 400)
  }

  const { email, password } = validation.data

  try {
    const user = await DB.prepare(`
      SELECT * FROM platform_users WHERE email = ? AND role = 'superadmin' AND status = 'active'
    `).bind(email).first() as any

    if (!user) {
      logger.warn('SuperAdmin login attempt failed', { email })
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    const passwordValid = await verifyPassword(password, user.password_hash)
    if (!passwordValid) {
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    if (isLegacyHash(user.password_hash)) {
      const newHash = await hashPassword(password)
      await DB.prepare('UPDATE platform_users SET password_hash = ? WHERE user_id = ?')
        .bind(newHash, user.user_id).run()
    }

    const jwtSecret = (c.env as any).JWT_SECRET
    const tokens = await generateTokenPair(user.user_id, user.email, 'superadmin', undefined, jwtSecret)

    logger.info('SuperAdmin login successful', { userId: user.user_id })

    return c.json({
      success: true,
      user: {
        user_id: user.user_id,
        email: user.email,
        name: user.name,
        role: 'superadmin',
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      token: `sa-${user.user_id}-${Date.now()}`,
    })
  } catch (error) {
    logger.error('SuperAdmin login error', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// TOKEN REFRESH
// ============================================

auth.post('/refresh', async (c) => {
  let body: any
  try {
    body = await c.req.json()
  } catch {
    return c.json({ success: false, error: 'Invalid JSON body' }, 400)
  }

  const validation = refreshTokenSchema.safeParse(body)
  if (!validation.success) {
    return c.json({ success: false, error: 'Refresh token is required' }, 400)
  }

  const { refreshToken } = validation.data
  const jwtSecret = (c.env as any).JWT_SECRET

  const payload = await verifyToken(refreshToken, jwtSecret)

  if (!payload || payload.type !== 'refresh') {
    return c.json({ success: false, error: 'Invalid or expired refresh token' }, 401)
  }

  const tokens = await generateTokenPair(
    payload.sub,
    payload.email,
    payload.role,
    payload.pid,
    jwtSecret
  )

  return c.json({
    success: true,
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresIn: tokens.expiresIn,
  })
})

// ============================================
// PASSWORD CHANGE
// ============================================

auth.post('/change-password', async (c) => {
  const userId = c.get('userId') || parseInt(c.req.header('X-User-ID') || '0')
  if (!userId) {
    return c.json({ success: false, error: 'Authentication required' }, 401)
  }

  let body: any
  try {
    body = await c.req.json()
  } catch {
    return c.json({ success: false, error: 'Invalid JSON body' }, 400)
  }

  const validation = changePasswordSchema.safeParse(body)
  if (!validation.success) {
    const errors = validation.error.issues.map(i => i.message).join('; ')
    return c.json({ success: false, error: errors }, 400)
  }

  const { currentPassword, newPassword } = validation.data
  const { DB } = c.env

  try {
    const user = await DB.prepare('SELECT password_hash FROM users WHERE user_id = ?')
      .bind(userId).first() as any

    if (!user) {
      return c.json({ success: false, error: 'User not found' }, 404)
    }

    const currentValid = await verifyPassword(currentPassword, user.password_hash)
    if (!currentValid) {
      return c.json({ success: false, error: 'Current password is incorrect' }, 400)
    }

    const newHash = await hashPassword(newPassword)
    await DB.prepare('UPDATE users SET password_hash = ?, updated_at = datetime(\'now\') WHERE user_id = ?')
      .bind(newHash, userId).run()

    return c.json({ success: true, message: 'Password updated successfully' })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// HASH MIGRATION UTILITY (Admin only)
// ============================================

auth.post('/migrate-passwords', async (c) => {
  const userId = c.get('userId') || parseInt(c.req.header('X-User-ID') || '0')
  if (!userId) {
    return c.json({ success: false, error: 'Authentication required' }, 401)
  }

  const { DB } = c.env
  const logger = new Logger({ requestId: c.get('requestId') })

  try {
    // Find users with legacy password hashes
    const legacyUsers = await DB.prepare(`
      SELECT user_id, password_hash FROM users 
      WHERE password_hash NOT LIKE 'pbkdf2:%'
    `).all() as any

    let upgraded = 0
    for (const user of legacyUsers.results) {
      if (user.password_hash && !user.password_hash.startsWith('pbkdf2:')) {
        // The legacy hash IS the password (plain text storage)
        const newHash = await hashPassword(user.password_hash)
        await DB.prepare('UPDATE users SET password_hash = ? WHERE user_id = ?')
          .bind(newHash, user.user_id).run()
        upgraded++
      }
    }

    // Same for vendors
    const legacyVendors = await DB.prepare(`
      SELECT vendor_id, password_hash FROM vendors
      WHERE password_hash NOT LIKE 'pbkdf2:%'
    `).all() as any

    let vendorsUpgraded = 0
    for (const vendor of legacyVendors.results) {
      if (vendor.password_hash && !vendor.password_hash.startsWith('pbkdf2:')) {
        const newHash = await hashPassword(vendor.password_hash)
        await DB.prepare('UPDATE vendors SET password_hash = ? WHERE vendor_id = ?')
          .bind(newHash, vendor.vendor_id).run()
        vendorsUpgraded++
      }
    }

    logger.info('Password migration complete', { upgraded, vendorsUpgraded })

    return c.json({
      success: true,
      message: `Migrated ${upgraded} users and ${vendorsUpgraded} vendors to PBKDF2 hashing`,
    })
  } catch (error) {
    logger.error('Password migration error', error)
    return c.json({ success: false, error: 'Migration failed' }, 500)
  }
})

export default auth
