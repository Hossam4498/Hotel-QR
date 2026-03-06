/**
 * Chatbot API Routes Module
 * RAG chatbot endpoints with voice support.
 * Mounted at /api/v2/chatbot/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'
import { validateBody } from '../middleware/validation'
import { Logger } from '../lib/logger'
import { chatbotMessageSchema } from '../validators/schemas'
import { sanitizeText } from '../lib/sanitize'
import { rateLimit } from '../middleware/auth'

const chatbot = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// Chatbot-specific rate limit: 30 messages per minute
const chatbotRateLimit = rateLimit(30, 60 * 1000)

// ============================================
// SEND MESSAGE
// ============================================

chatbot.post('/message', chatbotRateLimit, validateBody(chatbotMessageSchema), async (c) => {
  const { DB } = c.env
  const data = c.get('validatedBody') as any
  const logger = new Logger({ requestId: c.get('requestId'), path: '/api/v2/chatbot/message' })

  try {
    const cleanMessage = sanitizeText(data.message, 2000)

    // Get chatbot settings
    const settings = await DB.prepare(
      'SELECT * FROM chatbot_settings WHERE property_id = ?'
    ).bind(data.property_id).first() as any

    // Get relevant knowledge base chunks
    const chunks = await DB.prepare(`
      SELECT content, metadata FROM chatbot_knowledge_base
      WHERE property_id = ? AND status = 'active'
      ORDER BY created_at DESC LIMIT 10
    `).bind(data.property_id).all()

    // Build context
    const context = chunks.results.map((c: any) => c.content).join('\n\n')

    // Get tier info if pass reference provided
    let tierContext = ''
    if (data.pass_reference) {
      const pass = await DB.prepare(`
        SELECT dp.*, t.tier_name, t.tier_level
        FROM digital_passes dp
        LEFT JOIN all_inclusive_tiers t ON dp.tier_id = t.tier_id
        WHERE dp.pass_reference = ? AND dp.property_id = ?
      `).bind(data.pass_reference, data.property_id).first() as any

      if (pass?.tier_name) {
        tierContext = `\nGuest is on ${pass.tier_name} tier (level ${pass.tier_level}).`
      }
    }

    // Call OpenAI if available
    const OPENAI_KEY = (c.env as any).OPENAI_API_KEY
    let response = 'I\'m sorry, I can only help with basic questions right now. Please contact the front desk for assistance.'

    if (OPENAI_KEY) {
      try {
        const { default: OpenAI } = await import('openai')
        const openai = new OpenAI({ apiKey: OPENAI_KEY })

        const systemPrompt = settings?.system_prompt ||
          'You are a helpful hotel concierge assistant. Be friendly, professional, and concise.'

        const completion = await openai.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: `${systemPrompt}\n\nHotel Knowledge Base:\n${context}${tierContext}\n\nLanguage: ${data.language || 'en'}`,
            },
            { role: 'user', content: cleanMessage },
          ],
          max_tokens: 500,
          temperature: 0.7,
        })

        response = completion.choices[0]?.message?.content || response
      } catch (aiError) {
        logger.error('OpenAI call failed', aiError)
      }
    }

    // Save to chat history
    const sessionId = data.session_id || crypto.randomUUID()
    await DB.prepare(`
      INSERT INTO chatbot_messages (
        property_id, session_id, role, content, language, created_at
      ) VALUES (?, ?, 'user', ?, ?, datetime('now'))
    `).bind(data.property_id, sessionId, cleanMessage, data.language || 'en').run()

    await DB.prepare(`
      INSERT INTO chatbot_messages (
        property_id, session_id, role, content, language, created_at
      ) VALUES (?, ?, 'assistant', ?, ?, datetime('now'))
    `).bind(data.property_id, sessionId, response, data.language || 'en').run()

    return c.json({
      success: true,
      response,
      session_id: sessionId,
    })
  } catch (error) {
    logger.error('Chatbot message failed', error)
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

// ============================================
// GET CHAT HISTORY
// ============================================

chatbot.get('/history', async (c) => {
  const { DB } = c.env
  const sessionId = c.req.query('session_id')
  const propertyId = c.req.query('property_id')

  if (!sessionId || !propertyId) {
    return c.json({ success: false, error: 'session_id and property_id required' }, 400)
  }

  try {
    const messages = await DB.prepare(`
      SELECT role, content, language, created_at
      FROM chatbot_messages
      WHERE session_id = ? AND property_id = ?
      ORDER BY created_at ASC
    `).bind(sessionId, propertyId).all()

    return c.json({ success: true, messages: messages.results })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default chatbot
