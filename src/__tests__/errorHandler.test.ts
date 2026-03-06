/**
 * Error Handler & Logger Tests
 * Tests AppError classes, error middleware behavior, and logger output.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  AppError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ValidationError,
  ConflictError,
  RateLimitError,
} from '../middleware/errorHandler'
import { Logger, createRequestLogger, appLogger } from '../lib/logger'

describe('Error Classes', () => {
  describe('AppError', () => {
    it('should create error with default 500 status', () => {
      const error = new AppError('Something went wrong')
      expect(error.statusCode).toBe(500)
      expect(error.message).toBe('Something went wrong')
      expect(error.isOperational).toBe(true)
      expect(error instanceof Error).toBe(true)
    })

    it('should create error with custom status code', () => {
      const error = new AppError('Bad Request', 400, 'BAD_REQUEST')
      expect(error.statusCode).toBe(400)
      expect(error.code).toBe('BAD_REQUEST')
    })

    it('should be identifiable as AppError', () => {
      const error = new AppError('test')
      expect(error instanceof AppError).toBe(true)
    })
  })

  describe('NotFoundError', () => {
    it('should create 404 error', () => {
      const error = new NotFoundError('User')
      expect(error.statusCode).toBe(404)
      expect(error.message).toBe('User not found')
      expect(error.code).toBe('NOT_FOUND')
    })

    it('should use default resource name', () => {
      const error = new NotFoundError()
      expect(error.message).toBe('Resource not found')
    })
  })

  describe('UnauthorizedError', () => {
    it('should create 401 error', () => {
      const error = new UnauthorizedError('Invalid token')
      expect(error.statusCode).toBe(401)
      expect(error.message).toBe('Invalid token')
      expect(error.code).toBe('UNAUTHORIZED')
    })

    it('should use default message', () => {
      const error = new UnauthorizedError()
      expect(error.message).toBe('Authentication required')
    })
  })

  describe('ForbiddenError', () => {
    it('should create 403 error', () => {
      const error = new ForbiddenError('No access')
      expect(error.statusCode).toBe(403)
      expect(error.code).toBe('FORBIDDEN')
    })
  })

  describe('ValidationError', () => {
    it('should create 400 error with details', () => {
      const details = [{ field: 'email', message: 'Invalid email' }]
      const error = new ValidationError('Validation failed', details)
      expect(error.statusCode).toBe(400)
      expect(error.code).toBe('VALIDATION_ERROR')
      expect(error.details).toEqual(details)
    })
  })

  describe('ConflictError', () => {
    it('should create 409 error', () => {
      const error = new ConflictError('Email already exists')
      expect(error.statusCode).toBe(409)
      expect(error.code).toBe('CONFLICT')
    })
  })

  describe('RateLimitError', () => {
    it('should create 429 error', () => {
      const error = new RateLimitError()
      expect(error.statusCode).toBe(429)
      expect(error.code).toBe('RATE_LIMIT_EXCEEDED')
    })
  })
})

describe('Logger', () => {
  let consoleSpy: any

  beforeEach(() => {
    consoleSpy = {
      log: vi.spyOn(console, 'log').mockImplementation(() => {}),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
      error: vi.spyOn(console, 'error').mockImplementation(() => {}),
    }
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Logger class', () => {
    it('should log info messages to console.log', () => {
      const logger = new Logger({ requestId: 'test-123' })
      logger.info('Test message', { key: 'value' })

      expect(consoleSpy.log).toHaveBeenCalled()
      const output = JSON.parse(consoleSpy.log.mock.calls[0][0])
      expect(output.level).toBe('info')
      expect(output.message).toBe('Test message')
      expect(output.requestId).toBe('test-123')
      expect(output.meta.key).toBe('value')
    })

    it('should log warn messages to console.warn', () => {
      const logger = new Logger()
      logger.warn('Warning message')

      expect(consoleSpy.warn).toHaveBeenCalled()
      const output = JSON.parse(consoleSpy.warn.mock.calls[0][0])
      expect(output.level).toBe('warn')
    })

    it('should log errors with error details', () => {
      const logger = new Logger()
      const error = new Error('Test error')
      logger.error('Something failed', error)

      expect(consoleSpy.error).toHaveBeenCalled()
      const output = JSON.parse(consoleSpy.error.mock.calls[0][0])
      expect(output.level).toBe('error')
      expect(output.meta.error.message).toBe('Test error')
      expect(output.meta.error.name).toBe('Error')
    })

    it('should handle non-Error objects in error logging', () => {
      const logger = new Logger()
      logger.error('Failed', 'string error')

      expect(consoleSpy.error).toHaveBeenCalled()
      const output = JSON.parse(consoleSpy.error.mock.calls[0][0])
      expect(output.meta.error.name).toBe('UnknownError')
    })

    it('should include timestamp in all log entries', () => {
      const logger = new Logger()
      logger.info('Test')

      const output = JSON.parse(consoleSpy.log.mock.calls[0][0])
      expect(output.timestamp).toBeTruthy()
      // Should be ISO string
      expect(new Date(output.timestamp).toISOString()).toBe(output.timestamp)
    })
  })

  describe('child logger', () => {
    it('should inherit parent context', () => {
      const parent = new Logger({ requestId: 'parent-123' })
      const child = parent.child({ method: 'GET', path: '/api/test' })
      child.info('Child message')

      const output = JSON.parse(consoleSpy.log.mock.calls[0][0])
      expect(output.requestId).toBe('parent-123')
      expect(output.method).toBe('GET')
      expect(output.path).toBe('/api/test')
    })
  })

  describe('createRequestLogger', () => {
    it('should create logger with request context', () => {
      const logger = createRequestLogger('req-456', 'POST', '/api/bookings')
      logger.info('Request logged')

      const output = JSON.parse(consoleSpy.log.mock.calls[0][0])
      expect(output.requestId).toBe('req-456')
      expect(output.method).toBe('POST')
      expect(output.path).toBe('/api/bookings')
    })
  })

  describe('appLogger', () => {
    it('should be a global Logger instance', () => {
      expect(appLogger).toBeInstanceOf(Logger)
    })
  })
})
