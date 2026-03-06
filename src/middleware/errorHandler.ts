/**
 * Global Error Handling Middleware.
 * Catches all unhandled errors, formats them consistently, and logs them.
 * Prevents sensitive error details from leaking to clients in production.
 */

import type { Context, Next } from 'hono'
import { Logger } from '../lib/logger'

/**
 * Custom application error class with HTTP status code support
 */
export class AppError extends Error {
  public readonly statusCode: number
  public readonly isOperational: boolean
  public readonly code?: string

  constructor(
    message: string,
    statusCode: number = 500,
    code?: string,
    isOperational: boolean = true
  ) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.code = code
    this.isOperational = isOperational
    Object.setPrototypeOf(this, AppError.prototype)
  }
}

// Convenience error factories
export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND')
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Authentication required') {
    super(message, 401, 'UNAUTHORIZED')
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Insufficient permissions') {
    super(message, 403, 'FORBIDDEN')
  }
}

export class ValidationError extends AppError {
  public readonly details?: any
  constructor(message: string, details?: any) {
    super(message, 400, 'VALIDATION_ERROR')
    this.details = details
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Resource already exists') {
    super(message, 409, 'CONFLICT')
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests. Please try again later.') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED')
  }
}

/**
 * Error handler middleware - catches all errors and returns consistent JSON responses.
 * MUST be registered as the FIRST middleware in the chain.
 */
export async function errorHandler(c: Context, next: Next): Promise<Response> {
  const requestId = c.get('requestId') || crypto.randomUUID().slice(0, 8)
  const startTime = Date.now()
  const logger = new Logger({
    requestId,
    method: c.req.method,
    path: c.req.path,
  })

  try {
    await next()

    // Log successful requests
    const duration = Date.now() - startTime
    if (c.res.status >= 400) {
      logger.warn(`Request completed with error status`, {
        statusCode: c.res.status,
        duration,
      })
    }

    return c.res
  } catch (error) {
    const duration = Date.now() - startTime

    // Handle known AppErrors
    if (error instanceof AppError) {
      logger.warn(`AppError: ${error.message}`, {
        statusCode: error.statusCode,
        code: error.code,
        duration,
      })

      return c.json({
        success: false,
        error: error.message,
        code: error.code,
        ...(error instanceof ValidationError && error.details
          ? { details: error.details }
          : {}),
        requestId,
      }, error.statusCode as any)
    }

    // Handle unknown errors
    const err = error instanceof Error ? error : new Error(String(error))
    logger.error('Unhandled error', err, { duration })

    return c.json({
      success: false,
      error: 'Internal server error',
      code: 'INTERNAL_ERROR',
      requestId,
      // Only include details in non-production for debugging
      ...(process.env.NODE_ENV !== 'production' ? { debug: err.message } : {}),
    }, 500)
  }
}

/**
 * Request ID middleware - adds a unique ID to every request for tracing.
 */
export async function requestIdMiddleware(c: Context, next: Next): Promise<void> {
  const requestId = c.req.header('X-Request-ID') || crypto.randomUUID().slice(0, 8)
  c.set('requestId', requestId)
  c.header('X-Request-ID', requestId)
  await next()
}

/**
 * Request logging middleware - logs request/response details.
 */
export async function requestLogger(c: Context, next: Next): Promise<void> {
  const startTime = Date.now()
  c.set('requestStart', startTime)

  await next()

  const duration = Date.now() - startTime
  const requestId = c.get('requestId') || '-'
  const method = c.req.method
  const path = c.req.path
  const status = c.res.status

  // Only log API routes (skip static files)
  if (path.startsWith('/api/') || method !== 'GET') {
    const logger = new Logger({ requestId, method, path })
    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info'
    logger[level](`${method} ${path} ${status}`, {
      statusCode: status,
      duration,
      userAgent: c.req.header('User-Agent')?.substring(0, 100),
    })
  }
}
