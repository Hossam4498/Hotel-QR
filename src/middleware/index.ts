/**
 * Middleware barrel export.
 * Centralizes all middleware imports for clean usage across route files.
 */

// Error handling
export {
  errorHandler,
  requestIdMiddleware,
  requestLogger,
  AppError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ValidationError,
  ConflictError,
  RateLimitError,
} from './errorHandler'

// Authentication & Authorization
export {
  authenticate,
  optionalAuth,
  getUserPermissions,
  checkPermission,
  getUserResourceAccess,
  requirePermission,
  requireResourceAccess,
  getAuthenticatedPropertyId,
  hasFeatureAccess,
  requireFeature,
  rateLimit,
  loginRateLimit,
  apiRateLimit,
} from './auth'

// Validation
export {
  validateBody,
  validateQuery,
  validateParams,
  requireJsonContentType,
  bodyLimit,
} from './validation'

// Security
export {
  securityHeaders,
  csrfProtection,
  generateCsrfToken,
  verifyCsrfToken,
  isAccountLocked,
} from './security'
