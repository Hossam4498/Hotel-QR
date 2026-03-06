/**
 * Digital Pass API Routes Module
 * Handles OnePass tri-method digital pass operations.
 * Mounted at /api/v2/pass/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { validateBody } from '../middleware/validation'
import { Logger } from '../lib/logger'
import { createDigitalPassSchema, updateDigitalPassSchema } from '../validators/schemas'
import { sanitizeText } from '../lib/sanitize'

const digitalPass = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// VERIFY PASS (QR, Face, NFC)
// ============================================

digitalPass.post('/verify', async (c) => {
  const { DB } = c.env
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/pass/verify' })

  let body: any
  try {
    body = await c.req.json()
  } catch {
    return c.json({ success: false, error: 'Invalid JSON body' }, 400)
  }

  const { method, pass_reference, property_id } = body

  if (!method || !pass_reference || !property_id) {
    return c.json({ success: false, error: 'method, pass_reference, and property_id required' }, 400)
  }

  if (!['qr', 'face', 'nfc'].includes(method)) {
    return c.json({ success: false, error: 'method must be qr, face, or nfc' }, 400)
  }

  try {
    const pass = await DB.prepare(`
      SELECT dp.*, t.tier_name, t.tier_level, t.color as tier_color
      FROM digital_passes dp
      LEFT JOIN all_inclusive_tiers t ON dp.tier_id = t.tier_id
      WHERE dp.pass_reference = ? AND dp.property_id = ?
        AND dp.pass_status = 'active'
        AND dp.valid_until >= date('now')
    `).bind(pass_reference, property_id).first() as any

    if (!pass) {
      logger.warn('Pass verification failed', { method, pass_reference })

      // Log fraud attempt
      await DB.prepare(`
        INSERT INTO analytics_events (property_id, event_type, metadata, created_at)
        VALUES (?, 'pass_verification_failed', ?, datetime('now'))
      `).bind(property_id, JSON.stringify({ method, pass_reference })).run()

      return c.json({ success: false, error: 'Invalid or expired pass' }, 404)
    }

    // Log successful verification
    await DB.prepare(`
      INSERT INTO analytics_events (property_id, event_type, entity_id, metadata, created_at)
      VALUES (?, 'pass_verified', ?, ?, datetime('now'))
    `).bind(property_id, pass.pass_id, JSON.stringify({ method })).run()

    logger.info('Pass verified', { passId: pass.pass_id, method })

    return c.json({
      success: true,
      pass: {
        pass_id: pass.pass_id,
        pass_reference: pass.pass_reference,
        primary_guest_name: pass.primary_guest_name,
        room_number: pass.room_number,
        tier: pass.tier_name ? {
          name: pass.tier_name,
          level: pass.tier_level,
          color: pass.tier_color,
        } : null,
        valid_from: pass.valid_from,
        valid_until: pass.valid_until,
        verification_method: method,
      },
    })
  } catch (error) {
    logger.error('Pass verification error', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// CREATE PASS (Admin)
// ============================================

digitalPass.post('/', validateBody(createDigitalPassSchema), async (c) => {
  const { DB } = c.env
  const data = c.get('validatedBody') as any
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/pass' })

  try {
    const passRef = `GP-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`
    const pin = String(Math.floor(100000 + Math.random() * 900000))

    const pass = await DB.prepare(`
      INSERT INTO digital_passes (
        property_id, pass_reference, pin_code, primary_guest_name,
        guest_email, guest_phone, room_number, tier_id,
        num_guests, valid_from, valid_until, pass_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', datetime('now'))
      RETURNING pass_id, pass_reference, pin_code
    `).bind(
      data.property_id, passRef, pin, sanitizeText(data.primary_guest_name),
      data.guest_email || null, data.guest_phone || null,
      data.room_number || null, data.tier_id || null,
      data.num_guests, data.valid_from, data.valid_until
    ).first() as any

    logger.info('Digital pass created', { passId: pass.pass_id, reference: pass.pass_reference })

    return c.json({
      success: true,
      pass: {
        pass_id: pass.pass_id,
        pass_reference: pass.pass_reference,
        pin_code: pass.pin_code,
      },
    }, 201)
  } catch (error) {
    logger.error('Pass creation failed', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// GET PASS DETAILS
// ============================================

digitalPass.get('/:pass_reference', async (c) => {
  const { DB } = c.env
  const passRef = c.req.param('pass_reference')

  try {
    const pass = await DB.prepare(`
      SELECT dp.*, t.tier_name, t.tier_level, t.color as tier_color,
        t.description as tier_description
      FROM digital_passes dp
      LEFT JOIN all_inclusive_tiers t ON dp.tier_id = t.tier_id
      WHERE dp.pass_reference = ?
    `).bind(passRef).first() as any

    if (!pass) {
      return c.json({ success: false, error: 'Pass not found' }, 404)
    }

    // Get family members
    const members = await DB.prepare(
      'SELECT * FROM pass_family_members WHERE pass_id = ?'
    ).bind(pass.pass_id).all()

    return c.json({
      success: true,
      pass: {
        ...pass,
        family_members: members.results,
      },
    })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default digitalPass
