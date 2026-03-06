/**
 * Guest API Routes Module
 * Handles guest-facing endpoints: session creation, activity browsing, booking.
 * 
 * NOTE: These routes mirror and ENHANCE existing monolith guest routes.
 * They are mounted at /api/v2/guest/* for the new secure API version.
 * The original /api/* routes in index.tsx continue to work for backward compatibility.
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { validateBody, validateQuery } from '../middleware/validation'
import { ValidationError } from '../middleware/errorHandler'
import { sanitizeText, sanitizeEmail, escapeHtml } from '../lib/sanitize'
import {
  createBookingSchema,
  createReservationSchema,
  createBeachBookingSchema,
  createFeedbackSchema,
  moodCheckSchema,
  chatbotMessageSchema,
  linkPassSchema,
  quickLookupSchema,
  paginationSchema,
} from '../validators/schemas'
import { Logger } from '../lib/logger'

const guest = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// GUEST SESSION / QR CODE ENTRY
// ============================================

/**
 * GET /session/:property_slug/:room_token
 * QR code entry point - creates guest session
 */
guest.get('/session/:property_slug/:room_token', async (c) => {
  const { property_slug, room_token } = c.req.param()
  const { DB } = c.env
  const logger = new Logger({ requestId: c.get('requestId'), path: c.req.path })

  if (!property_slug || !room_token) {
    return c.json({ success: false, error: 'Invalid QR code parameters' }, 400)
  }

  try {
    const room = await DB.prepare(`
      SELECT r.*, p.* FROM rooms r
      JOIN properties p ON r.property_id = p.property_id
      WHERE r.qr_code_data = ? AND p.slug = ? AND p.status = 'active'
    `).bind(room_token, property_slug).first() as any

    if (!room) {
      return c.json({ success: false, error: 'Invalid QR code or property' }, 404)
    }

    const session_token = crypto.randomUUID()
    const guestRecord = await DB.prepare(`
      INSERT INTO guests (property_id, room_id, session_token, preferred_language)
      VALUES (?, ?, ?, 'en')
      RETURNING guest_id, session_token
    `).bind(room.property_id, room.room_id, session_token).first() as any

    // Log analytics
    await DB.prepare(`
      INSERT INTO analytics_events (property_id, guest_id, event_type, entity_id, metadata)
      VALUES (?, ?, 'qr_scan', ?, ?)
    `).bind(room.property_id, guestRecord.guest_id, room.room_id, JSON.stringify({ room_token })).run()

    logger.info('Guest session created via QR scan', { propertyId: room.property_id, roomId: room.room_id })

    return c.json({
      success: true,
      session_token: guestRecord.session_token,
      property: {
        property_id: room.property_id,
        name: room.name,
        slug: room.slug,
        primary_color: room.primary_color,
        secondary_color: room.secondary_color,
      },
      room: {
        room_id: room.room_id,
        room_number: room.room_number,
        room_type: room.room_type,
      },
    })
  } catch (error) {
    logger.error('Guest session creation failed', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// ACTIVITY BROWSING (READ-ONLY)
// ============================================

/**
 * GET /activities - List activities with filtering
 */
guest.get('/activities', async (c) => {
  const { DB } = c.env
  const property_id = c.req.query('property_id')
  const category_id = c.req.query('category_id')
  const page = parseInt(c.req.query('page') || '1')
  const limit = Math.min(parseInt(c.req.query('limit') || '20'), 100)
  const offset = (page - 1) * limit

  try {
    let sql = `
      SELECT a.*, v.business_name as vendor_name, c.name_en as category_name
      FROM activities a
      JOIN vendors v ON a.vendor_id = v.vendor_id
      JOIN categories c ON a.category_id = c.category_id
      JOIN vendor_properties vp ON v.vendor_id = vp.vendor_id
      WHERE a.status = 'active'
    `
    const params: any[] = []

    if (property_id) {
      sql += ' AND vp.property_id = ?'
      params.push(parseInt(property_id))
    }
    if (category_id) {
      sql += ' AND a.category_id = ?'
      params.push(parseInt(category_id))
    }

    sql += ` ORDER BY a.is_featured DESC, a.popularity_score DESC LIMIT ? OFFSET ?`
    params.push(limit, offset)

    const stmt = DB.prepare(sql)
    const bound = params.length > 0 ? stmt.bind(...params) : stmt
    const activities = await bound.all()

    return c.json({
      success: true,
      activities: activities.results,
      meta: { page, limit, total: activities.results.length },
    })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// PASS LINKING (with validation)
// ============================================

/**
 * POST /link-pass - Link a digital pass to guest session
 */
guest.post('/link-pass', validateBody(linkPassSchema), async (c) => {
  const { DB } = c.env
  const data = c.get('validatedBody') as any
  const logger = new Logger({ requestId: c.get('requestId'), path: c.req.path })

  try {
    const pass = await DB.prepare(`
      SELECT * FROM digital_passes
      WHERE pass_reference = ? AND property_id = ? AND pass_status = 'active'
        AND valid_until >= date('now')
    `).bind(data.pass_reference, data.property_id).first() as any

    if (!pass) {
      return c.json({ success: false, error: 'Invalid or expired pass reference' }, 404)
    }

    logger.info('Pass linked successfully', { passId: pass.pass_id, propertyId: data.property_id })

    return c.json({
      success: true,
      pass: {
        pass_id: pass.pass_id,
        pass_reference: pass.pass_reference,
        primary_guest_name: pass.primary_guest_name,
        guest_email: pass.guest_email,
        guest_phone: pass.guest_phone,
        room_number: pass.room_number,
        tier_id: pass.tier_id,
        valid_from: pass.valid_from,
        valid_until: pass.valid_until,
      },
    })
  } catch (error) {
    logger.error('Pass linking failed', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// QUICK LOOKUP
// ============================================

/**
 * POST /quick-lookup - Find guest pass by room number or email
 */
guest.post('/quick-lookup', validateBody(quickLookupSchema), async (c) => {
  const { DB } = c.env
  const data = c.get('validatedBody') as any

  try {
    let pass: any = null

    if (data.room_number) {
      pass = await DB.prepare(`
        SELECT * FROM digital_passes
        WHERE room_number = ? AND property_id = ? AND pass_status = 'active'
          AND valid_until >= date('now')
        ORDER BY created_at DESC LIMIT 1
      `).bind(data.room_number, data.property_id).first()
    } else if (data.email) {
      pass = await DB.prepare(`
        SELECT * FROM digital_passes
        WHERE guest_email = ? AND property_id = ? AND pass_status = 'active'
          AND valid_until >= date('now')
        ORDER BY created_at DESC LIMIT 1
      `).bind(data.email, data.property_id).first()
    }

    if (!pass) {
      return c.json({ success: false, error: 'No active pass found' }, 404)
    }

    return c.json({
      success: true,
      pass: {
        pass_id: pass.pass_id,
        pass_reference: pass.pass_reference,
        primary_guest_name: pass.primary_guest_name,
        guest_email: pass.guest_email,
        guest_phone: pass.guest_phone,
        room_number: pass.room_number,
        tier_id: pass.tier_id,
        valid_from: pass.valid_from,
        valid_until: pass.valid_until,
      },
    })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default guest
