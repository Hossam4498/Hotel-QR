/**
 * Restaurant API Routes Module
 * Handles restaurant bookings, waitlist, menus.
 * Mounted at /api/v2/restaurant/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { validateBody } from '../middleware/validation'
import { Logger } from '../lib/logger'
import { createReservationSchema, createTableSchema } from '../validators/schemas'
import { sanitizeText } from '../lib/sanitize'

const restaurant = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// RESTAURANT RESERVATIONS
// ============================================

restaurant.post('/reservations', validateBody(createReservationSchema), async (c) => {
  const { DB } = c.env
  const data = c.get('validatedBody') as any
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/restaurant/reservations' })

  try {
    // Validate table capacity if table is specified
    if (data.table_id) {
      const table = await DB.prepare(
        'SELECT * FROM restaurant_tables WHERE table_id = ? AND offering_id = ?'
      ).bind(data.table_id, data.offering_id).first() as any

      if (!table) {
        return c.json({ success: false, error: 'Table not found' }, 404)
      }

      if (data.party_size > table.capacity) {
        return c.json({
          success: false,
          error: `Table capacity is ${table.capacity} guests. Please select a larger table.`,
        }, 400)
      }

      // Check for conflicts
      const conflict = await DB.prepare(`
        SELECT COUNT(*) as count FROM restaurant_reservations
        WHERE table_id = ? AND reservation_date = ? AND reservation_time = ?
          AND status IN ('confirmed', 'seated')
      `).bind(data.table_id, data.reservation_date, data.reservation_time).first() as any

      if (conflict?.count > 0) {
        return c.json({ success: false, error: 'Table already reserved for this time' }, 409)
      }
    }

    const reservationCode = `RES-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`

    const reservation = await DB.prepare(`
      INSERT INTO restaurant_reservations (
        offering_id, property_id, table_id, guest_name, guest_email,
        guest_phone, party_size, reservation_date, reservation_time,
        special_requests, room_number, reservation_code, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', datetime('now'))
      RETURNING reservation_id, reservation_code
    `).bind(
      data.offering_id, data.property_id, data.table_id || null,
      sanitizeText(data.guest_name), data.guest_email || null,
      data.guest_phone || null, data.party_size,
      data.reservation_date, data.reservation_time,
      data.special_requests ? sanitizeText(data.special_requests) : null,
      data.room_number || null, reservationCode
    ).first() as any

    logger.info('Reservation created', { reservationId: reservation.reservation_id })

    return c.json({
      success: true,
      reservation: {
        reservation_id: reservation.reservation_id,
        reservation_code: reservation.reservation_code,
        status: 'confirmed',
      },
    }, 201)
  } catch (error) {
    logger.error('Reservation creation failed', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// RESTAURANT MENUS (Guest-facing)
// ============================================

restaurant.get('/menus/:menu_id/items', async (c) => {
  const { DB } = c.env
  const menuId = parseInt(c.req.param('menu_id'))

  if (isNaN(menuId) || menuId <= 0) {
    return c.json({ success: false, error: 'Invalid menu ID' }, 400)
  }

  try {
    const items = await DB.prepare(`
      SELECT * FROM menu_items
      WHERE menu_id = ? AND status = 'active'
      ORDER BY display_order, category, item_name
    `).bind(menuId).all()

    return c.json({ success: true, items: items.results })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// WAITLIST
// ============================================

restaurant.post('/waitlist', async (c) => {
  const { DB } = c.env
  let body: any

  try {
    body = await c.req.json()
  } catch {
    return c.json({ success: false, error: 'Invalid JSON body' }, 400)
  }

  const { offering_id, property_id, guest_name, guest_phone, party_size } = body

  if (!offering_id || !property_id || !guest_name || !party_size) {
    return c.json({ success: false, error: 'Missing required fields' }, 400)
  }

  try {
    const entry = await DB.prepare(`
      INSERT INTO restaurant_waitlist (
        offering_id, property_id, guest_name, guest_phone, party_size, status, created_at
      ) VALUES (?, ?, ?, ?, ?, 'waiting', datetime('now'))
      RETURNING waitlist_id
    `).bind(
      offering_id, property_id,
      sanitizeText(guest_name),
      guest_phone ? sanitizeText(guest_phone) : null,
      Math.min(Math.max(parseInt(party_size), 1), 50)
    ).first() as any

    return c.json({ success: true, waitlist_id: entry.waitlist_id }, 201)
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default restaurant
