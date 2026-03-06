/**
 * Admin API Routes Module
 * Handles hotel admin endpoints: dashboard, settings, user management.
 * Mounted at /api/v2/admin/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { authenticate, requirePermission, getAuthenticatedPropertyId } from '../middleware/auth'
import { validateBody } from '../middleware/validation'
import { Logger } from '../lib/logger'
import { verifyPassword, hashPassword, isLegacyHash } from '../lib/password'
import { generateTokenPair } from '../lib/jwt'
import { loginRateLimit } from '../middleware/auth'
import { loginSchema, createUserSchema, updateUserSchema, propertySettingsSchema } from '../validators/schemas'
import { sanitizeText, sanitizeEmail } from '../lib/sanitize'

const admin = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// ADMIN LOGIN (Enhanced with JWT + PBKDF2)
// ============================================

admin.post('/login', loginRateLimit, validateBody(loginSchema), async (c) => {
  const { DB } = c.env
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/admin/login' })
  const data = c.get('validatedBody') as any

  try {
    const user = await DB.prepare(`
      SELECT u.*, r.role_name FROM users u
      LEFT JOIN roles r ON u.role_id = r.role_id
      WHERE u.email = ? AND u.status = 'active'
    `).bind(data.email).first() as any

    if (!user) {
      logger.warn('Admin login failed - user not found', { email: data.email })
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    const passwordValid = await verifyPassword(data.password, user.password_hash)
    if (!passwordValid) {
      logger.warn('Admin login failed - wrong password', { userId: user.user_id })

      // Account lockout: Track failed attempts
      const failedAttempts = (user.failed_login_attempts || 0) + 1
      await DB.prepare(`
        UPDATE users SET failed_login_attempts = ?, last_failed_login = datetime('now')
        WHERE user_id = ?
      `).bind(failedAttempts, user.user_id).run()

      if (failedAttempts >= 5) {
        await DB.prepare(`UPDATE users SET status = 'locked' WHERE user_id = ?`)
          .bind(user.user_id).run()
        logger.warn('Account locked due to failed attempts', { userId: user.user_id, attempts: failedAttempts })
        return c.json({ success: false, error: 'Account locked. Contact administrator.' }, 423)
      }

      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    // Upgrade legacy hash
    if (isLegacyHash(user.password_hash)) {
      const newHash = await hashPassword(data.password)
      await DB.prepare('UPDATE users SET password_hash = ? WHERE user_id = ?')
        .bind(newHash, user.user_id).run()
      logger.info('Upgraded admin password hash', { userId: user.user_id })
    }

    // Reset failed attempts on successful login
    await DB.prepare(`
      UPDATE users SET last_login = datetime('now'), failed_login_attempts = 0 WHERE user_id = ?
    `).bind(user.user_id).run()

    // Generate JWT
    const jwtSecret = (c.env as any).JWT_SECRET
    const tokens = await generateTokenPair(user.user_id, user.email, user.role, user.property_id, jwtSecret)

    // Get permissions
    const permResult = await DB.prepare(`
      SELECT DISTINCT p.permission_key FROM permissions p
      WHERE p.permission_id IN (
        SELECT rp.permission_id FROM users u
        JOIN roles r ON u.role_id = r.role_id
        JOIN role_permissions rp ON r.role_id = rp.role_id WHERE u.user_id = ?
        UNION
        SELECT up.permission_id FROM user_permissions up WHERE up.user_id = ? AND up.is_granted = 1
      )
    `).bind(user.user_id, user.user_id).all()
    const permissions = permResult.results.map((r: any) => r.permission_key)

    // Resource access
    const restAccess = await DB.prepare(
      'SELECT resource_id FROM user_resource_access WHERE user_id = ? AND resource_type = ?'
    ).bind(user.user_id, 'restaurant').all()
    const beachAccess = await DB.prepare(
      'SELECT resource_id FROM user_resource_access WHERE user_id = ? AND resource_type = ?'
    ).bind(user.user_id, 'beach').all()

    // Smart redirect
    let redirectTo = '/admin/dashboard'
    const hasFullAccess = permissions.includes('frontdesk_view') ||
      permissions.includes('analytics_view') || permissions.length > 10
    if (!hasFullAccess) {
      if (permissions.some((p: string) => p?.startsWith('beach_'))) redirectTo = '/admin/beach-management'
      else if (permissions.some((p: string) => p?.startsWith('restaurant_'))) redirectTo = '/admin/restaurant-management'
    }

    logger.info('Admin login successful', { userId: user.user_id })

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
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      token: `admin-${user.user_id}-${Date.now()}`,
    })
  } catch (error) {
    logger.error('Admin login error', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// ADMIN DASHBOARD
// ============================================

admin.get('/dashboard', async (c) => {
  const { DB } = c.env
  const propertyId = c.req.header('X-Property-ID')

  if (!propertyId) {
    return c.json({ success: false, error: 'Property ID required' }, 400)
  }

  try {
    const bookings = await DB.prepare(`
      SELECT COUNT(*) as count FROM bookings
      WHERE property_id = ? AND activity_date = date('now')
    `).bind(propertyId).first() as any

    const revenue = await DB.prepare(`
      SELECT COALESCE(SUM(total_price), 0) as total FROM bookings
      WHERE property_id = ? AND payment_status = 'paid'
        AND created_at >= date('now', 'start of month')
    `).bind(propertyId).first() as any

    const vendors = await DB.prepare(`
      SELECT COUNT(*) as count FROM vendor_properties
      WHERE property_id = ? AND status = 'active'
    `).bind(propertyId).first() as any

    const guests = await DB.prepare(`
      SELECT COUNT(DISTINCT guest_id) as count FROM guests
      WHERE property_id = ? AND created_at >= date('now', '-7 days')
    `).bind(propertyId).first() as any

    return c.json({
      success: true,
      stats: {
        today_bookings: bookings?.count || 0,
        monthly_revenue: revenue?.total || 0,
        active_vendors: vendors?.count || 0,
        weekly_guests: guests?.count || 0,
      },
    })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// PROPERTY SETTINGS
// ============================================

admin.put('/settings', validateBody(propertySettingsSchema), async (c) => {
  const { DB } = c.env
  const propertyId = c.req.header('X-Property-ID')
  const data = c.get('validatedBody') as any

  if (!propertyId) {
    return c.json({ success: false, error: 'Property ID required' }, 400)
  }

  try {
    const fields: string[] = []
    const values: any[] = []

    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined && value !== null) {
        fields.push(`${key} = ?`)
        values.push(typeof value === 'string' ? sanitizeText(value) : value)
      }
    }

    if (fields.length === 0) {
      return c.json({ success: false, error: 'No fields to update' }, 400)
    }

    fields.push('updated_at = datetime(\'now\')')
    values.push(propertyId)

    await DB.prepare(`UPDATE properties SET ${fields.join(', ')} WHERE property_id = ?`)
      .bind(...values).run()

    return c.json({ success: true, message: 'Settings updated' })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default admin
