/**
 * Feedback & Mood Check API Routes Module
 * Mounted at /api/v2/feedback/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { validateBody } from '../middleware/validation'
import { Logger } from '../lib/logger'
import { createFeedbackSchema, moodCheckSchema } from '../validators/schemas'
import { sanitizeText } from '../lib/sanitize'

const feedback = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// SUBMIT FEEDBACK
// ============================================

feedback.post('/', validateBody(createFeedbackSchema), async (c) => {
  const { DB } = c.env
  const data = c.get('validatedBody') as any
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/feedback' })

  try {
    const entry = await DB.prepare(`
      INSERT INTO feedback (
        form_id, property_id, guest_name, guest_email, guest_room,
        pass_reference, rating, responses, comment, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      RETURNING feedback_id
    `).bind(
      data.form_id || null, data.property_id,
      data.guest_name ? sanitizeText(data.guest_name) : null,
      data.guest_email || null, data.guest_room || null,
      data.pass_reference || null, data.rating || null,
      data.responses ? JSON.stringify(data.responses) : null,
      data.comment ? sanitizeText(data.comment) : null
    ).first() as any

    logger.info('Feedback submitted', { feedbackId: entry.feedback_id })

    return c.json({ success: true, feedback_id: entry.feedback_id }, 201)
  } catch (error) {
    logger.error('Feedback submission failed', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// MOOD CHECK
// ============================================

feedback.post('/mood', validateBody(moodCheckSchema), async (c) => {
  const { DB } = c.env
  const data = c.get('validatedBody') as any
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/feedback/mood' })

  try {
    const entry = await DB.prepare(`
      INSERT INTO guest_mood_checks (
        pass_reference, property_id, mood_rating, mood_category,
        comment, areas_of_concern, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
      RETURNING mood_check_id
    `).bind(
      data.pass_reference, data.property_id, data.mood_rating,
      data.mood_category || null,
      data.comment ? sanitizeText(data.comment) : null,
      data.areas_of_concern ? JSON.stringify(data.areas_of_concern) : null
    ).first() as any

    // Trigger alert for low mood
    if (data.mood_rating <= 2) {
      logger.warn('Low mood alert triggered', {
        moodCheckId: entry.mood_check_id,
        rating: data.mood_rating,
        propertyId: data.property_id,
      })

      await DB.prepare(`
        INSERT INTO analytics_events (property_id, event_type, metadata, created_at)
        VALUES (?, 'low_mood_alert', ?, datetime('now'))
      `).bind(data.property_id, JSON.stringify({
        mood_check_id: entry.mood_check_id,
        rating: data.mood_rating,
        areas: data.areas_of_concern,
      })).run()
    }

    return c.json({ success: true, mood_check_id: entry.mood_check_id }, 201)
  } catch (error) {
    logger.error('Mood check failed', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// GET FEEDBACK STATS (Admin)
// ============================================

feedback.get('/stats', async (c) => {
  const { DB } = c.env
  const propertyId = c.req.query('property_id')

  if (!propertyId) {
    return c.json({ success: false, error: 'property_id is required' }, 400)
  }

  try {
    const stats = await DB.prepare(`
      SELECT
        COUNT(*) as total_feedback,
        AVG(rating) as avg_rating,
        SUM(CASE WHEN rating >= 4 THEN 1 ELSE 0 END) as positive,
        SUM(CASE WHEN rating <= 2 THEN 1 ELSE 0 END) as negative,
        SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) as neutral
      FROM feedback
      WHERE property_id = ?
    `).bind(propertyId).first() as any

    const moodStats = await DB.prepare(`
      SELECT
        COUNT(*) as total_checks,
        AVG(mood_rating) as avg_mood,
        SUM(CASE WHEN mood_rating <= 2 THEN 1 ELSE 0 END) as low_mood_count
      FROM guest_mood_checks
      WHERE property_id = ?
    `).bind(propertyId).first() as any

    return c.json({
      success: true,
      feedback: stats,
      mood: moodStats,
    })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default feedback
