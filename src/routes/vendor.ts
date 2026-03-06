/**
 * Vendor API Routes Module
 * Handles vendor-facing endpoints: dashboard, bookings, activities.
 * Mounted at /api/v2/vendor/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { authenticate } from '../middleware/auth'
import { validateBody } from '../middleware/validation'
import { Logger } from '../lib/logger'
import { verifyPassword, hashPassword, isLegacyHash } from '../lib/password'
import { generateTokenPair } from '../lib/jwt'
import { loginRateLimit } from '../middleware/auth'
import { vendorLoginSchema, createActivitySchema } from '../validators/schemas'
import { sanitizeText } from '../lib/sanitize'

const vendor = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// VENDOR AUTH (Enhanced)
// ============================================

vendor.post('/login', loginRateLimit, validateBody(vendorLoginSchema), async (c) => {
  const { DB } = c.env
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/vendor/login' })
  const data = c.get('validatedBody') as any

  try {
    const v = await DB.prepare(`
      SELECT * FROM vendors WHERE email = ? AND status = 'active'
    `).bind(data.email).first() as any

    if (!v) {
      logger.warn('Vendor login attempt with invalid email', { email: data.email })
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    const passwordValid = await verifyPassword(data.password, v.password_hash)
    if (!passwordValid) {
      logger.warn('Vendor login - wrong password', { email: data.email })
      return c.json({ success: false, error: 'Invalid credentials' }, 401)
    }

    // Upgrade legacy hash
    if (isLegacyHash(v.password_hash)) {
      const newHash = await hashPassword(data.password)
      await DB.prepare('UPDATE vendors SET password_hash = ? WHERE vendor_id = ?')
        .bind(newHash, v.vendor_id).run()
      logger.info('Upgraded vendor password hash', { vendorId: v.vendor_id })
    }

    // Generate JWT
    const jwtSecret = (c.env as any).JWT_SECRET
    const tokens = await generateTokenPair(v.vendor_id, v.email, 'vendor', undefined, jwtSecret)

    logger.info('Vendor login successful', { vendorId: v.vendor_id })

    return c.json({
      success: true,
      vendor: {
        vendor_id: v.vendor_id,
        business_name: v.business_name,
        email: v.email,
        slug: v.slug,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresIn: tokens.expiresIn,
      // Legacy compat
      token: `vendor-${v.vendor_id}-${Date.now()}`,
    })
  } catch (error) {
    logger.error('Vendor login error', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// VENDOR DASHBOARD
// ============================================

vendor.get('/dashboard', async (c) => {
  const { DB } = c.env
  const vendorId = c.req.header('X-Vendor-ID')

  if (!vendorId) {
    return c.json({ success: false, error: 'Vendor ID required' }, 401)
  }

  try {
    const stats = await DB.prepare(`
      SELECT
        (SELECT COUNT(*) FROM bookings WHERE vendor_id = ? AND booking_status = 'confirmed') as active_bookings,
        (SELECT COUNT(*) FROM bookings WHERE vendor_id = ? AND activity_date = date('now')) as today_bookings,
        (SELECT COALESCE(SUM(total_price), 0) FROM bookings WHERE vendor_id = ? AND payment_status = 'paid' AND created_at >= date('now', 'start of month')) as monthly_revenue,
        (SELECT COUNT(*) FROM activities WHERE vendor_id = ? AND status = 'active') as active_activities
    `).bind(vendorId, vendorId, vendorId, vendorId).first() as any

    return c.json({ success: true, stats })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// VENDOR ACTIVITIES
// ============================================

vendor.get('/activities', async (c) => {
  const { DB } = c.env
  const vendorId = c.req.header('X-Vendor-ID')

  if (!vendorId) {
    return c.json({ success: false, error: 'Vendor ID required' }, 401)
  }

  try {
    const activities = await DB.prepare(`
      SELECT a.*, c.name_en as category_name
      FROM activities a
      LEFT JOIN categories c ON a.category_id = c.category_id
      WHERE a.vendor_id = ?
      ORDER BY a.created_at DESC
    `).bind(vendorId).all()

    return c.json({ success: true, activities: activities.results })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

vendor.post('/activities', validateBody(createActivitySchema), async (c) => {
  const { DB } = c.env
  const vendorId = c.req.header('X-Vendor-ID')
  const data = c.get('validatedBody') as any

  if (!vendorId) {
    return c.json({ success: false, error: 'Vendor ID required' }, 401)
  }

  try {
    const activity = await DB.prepare(`
      INSERT INTO activities (
        vendor_id, category_id, title_en, title_ar,
        short_description_en, short_description_ar,
        full_description_en, full_description_ar,
        duration_minutes, capacity_per_slot, price, currency, price_type,
        requirements, includes, images, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      RETURNING activity_id
    `).bind(
      vendorId, data.category_id, data.title_en, data.title_ar || null,
      data.short_description_en || null, data.short_description_ar || null,
      data.full_description_en || null, data.full_description_ar || null,
      data.duration_minutes, data.capacity_per_slot, data.price, data.currency,
      data.price_type, data.requirements || null, data.includes || null,
      data.images || null, data.status
    ).first() as any

    return c.json({ success: true, activity_id: activity.activity_id }, 201)
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default vendor
