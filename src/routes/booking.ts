/**
 * Booking API Routes Module
 * Handles activity bookings with full validation.
 * Mounted at /api/v2/bookings/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { validateBody } from '../middleware/validation'
import { Logger } from '../lib/logger'
import { createBookingSchema, updateBookingStatusSchema } from '../validators/schemas'
import { sanitizeText } from '../lib/sanitize'

const bookings = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

function generateBookingReference(): string {
  const date = new Date().toISOString().slice(2, 10).replace(/-/g, '')
  const random = Math.random().toString(36).substring(2, 6).toUpperCase()
  return `HB-${date}-${random}`
}

// ============================================
// CREATE BOOKING (Enhanced with full validation)
// ============================================

bookings.post('/', validateBody(createBookingSchema), async (c) => {
  const { DB } = c.env
  const data = c.get('validatedBody') as any
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/bookings' })

  try {
    // Fetch activity
    const activity = await DB.prepare(`
      SELECT a.*, v.commission_rate FROM activities a
      JOIN vendors v ON a.vendor_id = v.vendor_id
      WHERE a.activity_id = ? AND a.status = 'active'
    `).bind(data.activity_id).first() as any

    if (!activity) {
      return c.json({ success: false, error: 'Activity not found or inactive' }, 404)
    }

    // Check availability
    const dayOfWeek = new Date(data.activity_date).toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
    const slot = await DB.prepare(`
      SELECT * FROM availability_schedule
      WHERE activity_id = ? AND (day_of_week = ? OR specific_date = ?)
        AND start_time = ?
    `).bind(data.activity_id, dayOfWeek, data.activity_date, data.activity_time).first() as any

    if (!slot) {
      return c.json({ success: false, error: 'Time slot not available' }, 400)
    }

    // Check capacity
    const existingBookings = await DB.prepare(`
      SELECT COALESCE(SUM(num_participants), 0) as total FROM bookings
      WHERE activity_id = ? AND activity_date = ? AND activity_time = ?
        AND booking_status IN ('confirmed', 'pending')
    `).bind(data.activity_id, data.activity_date, data.activity_time).first() as any

    const remaining = slot.max_slots - (existingBookings?.total || 0)
    if (data.num_participants > remaining) {
      return c.json({
        success: false,
        error: `Only ${remaining} spots remaining for this slot`,
      }, 400)
    }

    // Calculate price
    const totalPrice = activity.price * data.num_participants
    const commission = totalPrice * ((activity.commission_rate || 15) / 100)

    // Create booking
    const bookingRef = generateBookingReference()
    const booking = await DB.prepare(`
      INSERT INTO bookings (
        booking_reference, guest_id, property_id, activity_id, vendor_id,
        activity_date, activity_time, num_participants, total_price,
        currency, commission_amount, payment_method, booking_status,
        guest_notes, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, datetime('now'))
      RETURNING booking_id, booking_reference
    `).bind(
      bookingRef, data.guest_id || null, data.property_id, data.activity_id,
      activity.vendor_id, data.activity_date, data.activity_time,
      data.num_participants, totalPrice, activity.currency || 'USD',
      commission, data.payment_method || 'cash',
      data.guest_notes ? sanitizeText(data.guest_notes) : null
    ).first() as any

    logger.info('Booking created', {
      bookingId: booking.booking_id,
      reference: booking.booking_reference,
      activityId: data.activity_id,
    })

    return c.json({
      success: true,
      booking: {
        booking_id: booking.booking_id,
        booking_reference: booking.booking_reference,
        activity_name: activity.title_en,
        activity_date: data.activity_date,
        activity_time: data.activity_time,
        num_participants: data.num_participants,
        total_price: totalPrice,
        currency: activity.currency || 'USD',
        status: 'confirmed',
      },
    }, 201)
  } catch (error) {
    logger.error('Booking creation failed', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// GET BOOKING
// ============================================

bookings.get('/:booking_id', async (c) => {
  const { DB } = c.env
  const bookingId = parseInt(c.req.param('booking_id'))

  if (isNaN(bookingId) || bookingId <= 0) {
    return c.json({ success: false, error: 'Invalid booking ID' }, 400)
  }

  try {
    const booking = await DB.prepare(`
      SELECT b.*, a.title_en as activity_name, v.business_name as vendor_name
      FROM bookings b
      JOIN activities a ON b.activity_id = a.activity_id
      JOIN vendors v ON b.vendor_id = v.vendor_id
      WHERE b.booking_id = ?
    `).bind(bookingId).first()

    if (!booking) {
      return c.json({ success: false, error: 'Booking not found' }, 404)
    }

    return c.json({ success: true, booking })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// CANCEL BOOKING
// ============================================

bookings.post('/:booking_id/cancel', async (c) => {
  const { DB } = c.env
  const bookingId = parseInt(c.req.param('booking_id'))

  if (isNaN(bookingId) || bookingId <= 0) {
    return c.json({ success: false, error: 'Invalid booking ID' }, 400)
  }

  try {
    const booking = await DB.prepare(`
      SELECT * FROM bookings WHERE booking_id = ? AND booking_status IN ('pending', 'confirmed')
    `).bind(bookingId).first() as any

    if (!booking) {
      return c.json({ success: false, error: 'Booking not found or already processed' }, 404)
    }

    await DB.prepare(`
      UPDATE bookings SET booking_status = 'cancelled', updated_at = datetime('now')
      WHERE booking_id = ?
    `).bind(bookingId).run()

    return c.json({ success: true, message: 'Booking cancelled successfully' })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default bookings
