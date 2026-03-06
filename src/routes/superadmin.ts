/**
 * Superadmin API Routes Module
 * Platform-level management: hotels, vendors, subscriptions.
 * Mounted at /api/v2/superadmin/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { Logger } from '../lib/logger'
import { verifyPassword, hashPassword, isLegacyHash } from '../lib/password'
import { generateTokenPair } from '../lib/jwt'
import { loginRateLimit } from '../middleware/auth'
import { validateBody } from '../middleware/validation'
import { loginSchema } from '../validators/schemas'

const superadmin = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// SUPERADMIN LOGIN
// ============================================

superadmin.post('/login', loginRateLimit, validateBody(loginSchema), async (c) => {
  const { DB } = c.env
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/superadmin/login' })
  const data = c.get('validatedBody') as any

  try {
    const user = await DB.prepare(`
      SELECT * FROM platform_users WHERE email = ? AND role = 'superadmin' AND status = 'active'
    `).bind(data.email).first() as any

    if (!user) {
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    const passwordValid = await verifyPassword(data.password, user.password_hash)
    if (!passwordValid) {
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    if (isLegacyHash(user.password_hash)) {
      const newHash = await hashPassword(data.password)
      await DB.prepare('UPDATE platform_users SET password_hash = ? WHERE user_id = ?')
        .bind(newHash, user.user_id).run()
    }

    const jwtSecret = (c.env as any).JWT_SECRET
    const tokens = await generateTokenPair(user.user_id, user.email, 'superadmin', undefined, jwtSecret)

    await DB.prepare('UPDATE platform_users SET last_login = datetime(\'now\') WHERE user_id = ?')
      .bind(user.user_id).run()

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
// PLATFORM STATS
// ============================================

superadmin.get('/stats', async (c) => {
  const { DB } = c.env

  try {
    const hotels = await DB.prepare("SELECT COUNT(*) as count FROM properties WHERE status != 'deleted'").first() as any
    const vendors = await DB.prepare('SELECT COUNT(*) as count FROM vendors').first() as any
    const bookings = await DB.prepare('SELECT COUNT(*) as count FROM bookings').first() as any
    const revenue = await DB.prepare(
      "SELECT COALESCE(SUM(total_price), 0) as total FROM bookings WHERE payment_status = 'paid'"
    ).first() as any
    const activeGuests = await DB.prepare(
      "SELECT COUNT(DISTINCT guest_id) as count FROM guests WHERE created_at >= date('now', '-30 days')"
    ).first() as any

    return c.json({
      success: true,
      stats: {
        total_hotels: hotels?.count || 0,
        total_vendors: vendors?.count || 0,
        total_bookings: bookings?.count || 0,
        total_revenue: revenue?.total || 0,
        active_guests_30d: activeGuests?.count || 0,
      },
    })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// PROPERTY MANAGEMENT
// ============================================

superadmin.get('/properties', async (c) => {
  const { DB } = c.env

  try {
    const properties = await DB.prepare(`
      SELECT p.property_id, p.name, p.slug, p.status, p.created_at,
        ps.plan_key
      FROM properties p
      LEFT JOIN property_subscriptions ps ON p.property_id = ps.property_id AND ps.status = 'active'
      ORDER BY p.created_at DESC
    `).all()

    return c.json({ success: true, properties: properties.results })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default superadmin
