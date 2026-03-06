/**
 * Beach Booking API Routes Module
 * Handles beach spot bookings, availability, occupancy.
 * Mounted at /api/v2/beach/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { validateBody } from '../middleware/validation'
import { Logger } from '../lib/logger'
import { createBeachBookingSchema } from '../validators/schemas'
import { sanitizeText } from '../lib/sanitize'

const beach = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// BEACH AVAILABILITY
// ============================================

beach.get('/availability', async (c) => {
  const { DB } = c.env
  const propertyId = c.req.query('property_id')
  const date = c.req.query('date') || new Date().toISOString().split('T')[0]

  if (!propertyId) {
    return c.json({ success: false, error: 'property_id is required' }, 400)
  }

  try {
    const spots = await DB.prepare(`
      SELECT bs.*,
        (SELECT COUNT(*) FROM beach_bookings bb
         WHERE bb.spot_id = bs.spot_id AND bb.booking_date = ?
           AND bb.status IN ('confirmed', 'checked_in')) as bookings_count
      FROM beach_spots bs
      WHERE bs.property_id = ? AND bs.status = 'active'
      ORDER BY bs.spot_number
    `).bind(date, propertyId).all()

    return c.json({
      success: true,
      spots: spots.results,
      date,
    })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// BEACH BOOKINGS
// ============================================

beach.post('/bookings', validateBody(createBeachBookingSchema), async (c) => {
  const { DB } = c.env
  const data = c.get('validatedBody') as any
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/beach/bookings' })

  try {
    // Check spot exists
    const spot = await DB.prepare(
      'SELECT * FROM beach_spots WHERE spot_id = ? AND property_id = ?'
    ).bind(data.spot_id, data.property_id).first() as any

    if (!spot) {
      return c.json({ success: false, error: 'Beach spot not found' }, 404)
    }

    // Check availability
    const existing = await DB.prepare(`
      SELECT COUNT(*) as count FROM beach_bookings
      WHERE spot_id = ? AND booking_date = ? AND status IN ('confirmed', 'checked_in')
    `).bind(data.spot_id, data.booking_date).first() as any

    if (existing?.count > 0) {
      return c.json({ success: false, error: 'Beach spot is already booked for this date' }, 409)
    }

    const bookingRef = `BB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`

    const booking = await DB.prepare(`
      INSERT INTO beach_bookings (
        property_id, spot_id, guest_name, guest_email, guest_phone,
        booking_date, time_slot, num_guests, room_number,
        special_requests, booking_reference, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', datetime('now'))
      RETURNING booking_id, booking_reference
    `).bind(
      data.property_id, data.spot_id,
      sanitizeText(data.guest_name),
      data.guest_email || null,
      data.guest_phone || null,
      data.booking_date,
      data.time_slot || 'full_day',
      data.num_guests,
      data.room_number || null,
      data.special_requests ? sanitizeText(data.special_requests) : null,
      bookingRef
    ).first() as any

    logger.info('Beach booking created', { bookingId: booking.booking_id })

    return c.json({
      success: true,
      booking: {
        booking_id: booking.booking_id,
        booking_reference: booking.booking_reference,
        status: 'confirmed',
      },
    }, 201)
  } catch (error) {
    logger.error('Beach booking failed', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// LIVE OCCUPANCY
// ============================================

beach.get('/occupancy', async (c) => {
  const { DB } = c.env
  const propertyId = c.req.query('property_id')

  if (!propertyId) {
    return c.json({ success: false, error: 'property_id is required' }, 400)
  }

  try {
    const today = new Date().toISOString().split('T')[0]
    const total = await DB.prepare(
      'SELECT COUNT(*) as count FROM beach_spots WHERE property_id = ? AND status = ?'
    ).bind(propertyId, 'active').first() as any

    const occupied = await DB.prepare(`
      SELECT COUNT(DISTINCT spot_id) as count FROM beach_bookings
      WHERE property_id = ? AND booking_date = ? AND status = 'checked_in'
    `).bind(propertyId, today).first() as any

    const totalSpots = total?.count || 0
    const occupiedSpots = occupied?.count || 0
    const percentage = totalSpots > 0 ? Math.round((occupiedSpots / totalSpots) * 100) : 0

    // Traffic light: green <50%, yellow 50-80%, red >80%
    const trafficLight = percentage < 50 ? 'green' : percentage < 80 ? 'yellow' : 'red'

    return c.json({
      success: true,
      occupancy: {
        total_spots: totalSpots,
        occupied: occupiedSpots,
        available: totalSpots - occupiedSpots,
        percentage,
        traffic_light: trafficLight,
      },
    })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default beach
