/**
 * Health Check & Status Routes Module
 * Provides system health monitoring, readiness checks, and version info.
 * Mounted at /api/v2/health/*
 */

import { Hono } from 'hono'
import type { Bindings, AppVariables } from '../types'

const health = new Hono<{ Bindings: Bindings; Variables: AppVariables }>()

// ============================================
// HEALTH CHECK
// ============================================

health.get('/', async (c) => {
  const startTime = Date.now()
  const { DB } = c.env

  let dbStatus = 'unknown'
  let dbLatency = 0

  try {
    const dbStart = Date.now()
    await DB.prepare('SELECT 1 as ok').first()
    dbLatency = Date.now() - dbStart
    dbStatus = 'healthy'
  } catch {
    dbStatus = 'unhealthy'
  }

  const status = dbStatus === 'healthy' ? 'healthy' : 'degraded'
  const httpCode = status === 'healthy' ? 200 : 503

  return c.json({
    status,
    timestamp: new Date().toISOString(),
    version: '2.0.0',
    uptime: process.uptime ? process.uptime() : undefined,
    checks: {
      database: {
        status: dbStatus,
        latency_ms: dbLatency,
      },
    },
    responseTime_ms: Date.now() - startTime,
  }, httpCode)
})

// ============================================
// READINESS CHECK (for load balancers)
// ============================================

health.get('/ready', async (c) => {
  const { DB } = c.env

  try {
    await DB.prepare('SELECT 1 as ok').first()
    return c.json({ ready: true }, 200)
  } catch {
    return c.json({ ready: false, error: 'Database not available' }, 503)
  }
})

// ============================================
// VERSION INFO
// ============================================

health.get('/version', (c) => {
  return c.json({
    name: 'GuestConnect',
    version: '2.0.0',
    environment: 'cloudflare-workers',
    features: [
      'jwt-auth',
      'pbkdf2-password-hashing',
      'input-validation',
      'rate-limiting',
      'structured-logging',
      'error-handling',
      'xss-protection',
      'csrf-protection',
      'security-headers',
    ],
    enhancements: {
      auth: 'JWT + PBKDF2 with legacy migration',
      validation: 'Zod schemas on all API inputs',
      security: 'Rate limiting, CSRF, XSS sanitization, security headers',
      logging: 'Structured JSON logging with request tracing',
      errors: 'Global error middleware with consistent responses',
      testing: 'Vitest with unit + integration tests',
    },
  })
})

// ============================================
// SYSTEM STATS (Admin only)
// ============================================

health.get('/stats', async (c) => {
  const { DB } = c.env

  try {
    const tables = await DB.prepare(`
      SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
      ORDER BY name
    `).all()

    const counts: Record<string, number> = {}
    for (const table of tables.results.slice(0, 20)) {
      try {
        const result = await DB.prepare(`SELECT COUNT(*) as count FROM "${(table as any).name}"`).first() as any
        counts[(table as any).name] = result?.count || 0
      } catch {
        counts[(table as any).name] = -1
      }
    }

    return c.json({
      success: true,
      tables: tables.results.length,
      records: counts,
    })
  } catch (error) {
    return c.json({ success: false, error: 'Internal server error' }, 500)
  }
})

export default health
