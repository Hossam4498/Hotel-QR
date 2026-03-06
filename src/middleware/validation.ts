/**
 * Request Validation Middleware.
 * Wraps Zod schemas into Hono middleware for automatic request body/query validation.
 */

import type { Context, Next } from 'hono'
import type { ZodSchema } from 'zod'
import { ValidationError } from './errorHandler'

/**
 * Validate request body against a Zod schema.
 * Parsed/sanitized data is stored in c.set('validatedBody', data).
 */
export function validateBody(schema: ZodSchema) {
  return async (c: Context, next: Next): Promise<void> => {
    let body: any

    try {
      body = await c.req.json()
    } catch {
      throw new ValidationError('Invalid JSON in request body')
    }

    const result = schema.safeParse(body)

    if (!result.success) {
      const formattedErrors = result.error.issues.map(issue => {
        const path = issue.path.join('.')
        return path ? `${path}: ${issue.message}` : issue.message
      }).join('; ')

      throw new ValidationError(
        `Validation failed: ${formattedErrors}`,
        result.error.issues.map(i => ({
          field: i.path.join('.'),
          message: i.message,
          code: i.code,
        }))
      )
    }

    c.set('validatedBody', result.data)
    await next()
  }
}

/**
 * Validate query parameters against a Zod schema.
 * Parsed data is stored in c.set('validatedQuery', data).
 */
export function validateQuery(schema: ZodSchema) {
  return async (c: Context, next: Next): Promise<void> => {
    const query = Object.fromEntries(
      new URL(c.req.url).searchParams.entries()
    )

    const result = schema.safeParse(query)

    if (!result.success) {
      const formattedErrors = result.error.issues.map(issue => {
        const path = issue.path.join('.')
        return path ? `${path}: ${issue.message}` : issue.message
      }).join('; ')

      throw new ValidationError(
        `Invalid query parameters: ${formattedErrors}`,
        result.error.issues.map(i => ({
          field: i.path.join('.'),
          message: i.message,
          code: i.code,
        }))
      )
    }

    c.set('validatedQuery', result.data)
    await next()
  }
}

/**
 * Validate URL parameters against a Zod schema.
 * Parsed data is stored in c.set('validatedParams', data).
 */
export function validateParams(schema: ZodSchema) {
  return async (c: Context, next: Next): Promise<void> => {
    const params: Record<string, string> = {}
    // Extract all route params
    const url = new URL(c.req.url)
    const pathParts = c.req.routePath?.split('/') || []
    const actualParts = url.pathname.split('/')

    // For Hono, params are accessed via c.req.param()
    // We'll validate a manually constructed params object
    const result = schema.safeParse(c.req.param())

    if (!result.success) {
      const formattedErrors = result.error.issues.map(issue => {
        const path = issue.path.join('.')
        return path ? `${path}: ${issue.message}` : issue.message
      }).join('; ')

      throw new ValidationError(
        `Invalid URL parameters: ${formattedErrors}`,
        result.error.issues
      )
    }

    c.set('validatedParams', result.data)
    await next()
  }
}

/**
 * Content-Type checking middleware.
 * Ensures POST/PUT/PATCH requests have proper Content-Type header.
 */
export async function requireJsonContentType(c: Context, next: Next): Promise<void> {
  const method = c.req.method
  
  if (['POST', 'PUT', 'PATCH'].includes(method)) {
    const contentType = c.req.header('Content-Type')
    if (contentType && !contentType.includes('application/json') && !contentType.includes('multipart/form-data')) {
      throw new ValidationError('Content-Type must be application/json')
    }
  }

  await next()
}

/**
 * Request body size limit middleware.
 * Prevents oversized payloads from consuming resources.
 */
export function bodyLimit(maxSizeBytes: number = 1024 * 1024) { // default 1MB
  return async (c: Context, next: Next): Promise<void> => {
    const contentLength = c.req.header('Content-Length')
    
    if (contentLength) {
      const size = parseInt(contentLength)
      if (size > maxSizeBytes) {
        throw new ValidationError(
          `Request body too large. Maximum size is ${Math.round(maxSizeBytes / 1024)}KB`
        )
      }
    }

    await next()
  }
}
