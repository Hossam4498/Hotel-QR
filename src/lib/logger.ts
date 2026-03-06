/**
 * Structured Logger for GuestConnect.
 * Produces JSON-formatted log entries for easy parsing by log aggregation services.
 * Supports log levels, request context, error serialization, and performance tracking.
 */

import { LogLevel, LogEntry } from '../types'

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  fatal: 4,
}

// Default minimum log level (can be overridden per-request)
const MIN_LOG_LEVEL: LogLevel = 'info'

export class Logger {
  private context: Partial<LogEntry>

  constructor(context?: Partial<LogEntry>) {
    this.context = context || {}
  }

  /**
   * Create a child logger with additional context
   */
  child(additionalContext: Partial<LogEntry>): Logger {
    return new Logger({ ...this.context, ...additionalContext })
  }

  /**
   * Core logging method
   */
  private log(level: LogLevel, message: string, meta?: Record<string, any>): void {
    if (LOG_LEVEL_PRIORITY[level] < LOG_LEVEL_PRIORITY[MIN_LOG_LEVEL]) {
      return
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...this.context,
      ...(meta ? { meta } : {}),
    }

    const output = JSON.stringify(entry)

    switch (level) {
      case 'error':
      case 'fatal':
        console.error(output)
        break
      case 'warn':
        console.warn(output)
        break
      default:
        console.log(output)
    }
  }

  debug(message: string, meta?: Record<string, any>): void {
    this.log('debug', message, meta)
  }

  info(message: string, meta?: Record<string, any>): void {
    this.log('info', message, meta)
  }

  warn(message: string, meta?: Record<string, any>): void {
    this.log('warn', message, meta)
  }

  error(message: string, error?: Error | unknown, meta?: Record<string, any>): void {
    const errorDetails = error instanceof Error
      ? { name: error.name, message: error.message, stack: error.stack }
      : error
        ? { name: 'UnknownError', message: String(error) }
        : undefined

    this.log('error', message, {
      ...meta,
      ...(errorDetails ? { error: errorDetails } : {}),
    })
  }

  fatal(message: string, error?: Error | unknown, meta?: Record<string, any>): void {
    const errorDetails = error instanceof Error
      ? { name: error.name, message: error.message, stack: error.stack }
      : error
        ? { name: 'UnknownError', message: String(error) }
        : undefined

    this.log('fatal', message, {
      ...meta,
      ...(errorDetails ? { error: errorDetails } : {}),
    })
  }
}

/**
 * Create a request-scoped logger
 */
export function createRequestLogger(requestId: string, method: string, path: string): Logger {
  return new Logger({ requestId, method, path })
}

/**
 * Global application logger (no request context)
 */
export const appLogger = new Logger()
