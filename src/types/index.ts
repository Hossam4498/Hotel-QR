/**
 * Shared type definitions for the GuestConnect platform.
 * Central location for all TypeScript types used across the application.
 */

import { Hono } from 'hono'

// ============================================
// CLOUDFLARE BINDINGS
// ============================================

export type Bindings = {
  DB: D1Database
  ASSETS: { fetch: (request: Request) => Promise<Response> }
  OPENAI_API_KEY?: string
  CRON_SECRET?: string
  JWT_SECRET?: string
}

// ============================================
// APPLICATION TYPES
// ============================================

export type AppType = Hono<{ Bindings: Bindings; Variables: AppVariables }>

export type AppVariables = {
  userId?: number
  propertyId?: number
  userPermissions?: string[]
  requestId?: string
  requestStart?: number
}

// ============================================
// USER & AUTH TYPES
// ============================================

export interface AuthenticatedUser {
  user_id: number
  email: string
  first_name: string
  last_name: string
  role: string
  property_id: number | null
  permissions: string[]
  status: string
}

export interface JWTPayload {
  sub: number       // user_id
  email: string
  role: string
  pid?: number      // property_id
  iat: number       // issued at
  exp: number       // expiration
  type: 'access' | 'refresh'
}

export interface LoginCredentials {
  email: string
  password: string
  property_id?: number
}

export interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

// ============================================
// PROPERTY & ROOM TYPES
// ============================================

export interface Property {
  property_id: number
  name: string
  slug: string
  brand_logo_url?: string
  primary_color: string
  secondary_color: string
  default_language: string
  supported_languages: string
  currency: string
  timezone: string
  contact_email?: string
  contact_phone?: string
  address?: string
  status: string
}

export interface Room {
  room_id: number
  property_id: number
  room_number: string
  room_type: string
  qr_code_data: string
  qr_code_url?: string
  status: string
}

// ============================================
// BOOKING TYPES
// ============================================

export interface Booking {
  booking_id: number
  booking_reference: string
  guest_id: number
  property_id: number
  activity_id: number
  vendor_id: number
  activity_date: string
  activity_time: string
  duration_minutes: number
  num_participants: number
  total_price: number
  currency: string
  booking_status: string
  payment_status: string
}

// ============================================
// DIGITAL PASS TYPES
// ============================================

export interface DigitalPass {
  pass_id: number
  pass_reference: string
  property_id: number
  primary_guest_name: string
  guest_email?: string
  guest_phone?: string
  room_number?: string
  tier_id?: number
  pass_status: string
  valid_from: string
  valid_until: string
  face_enrolled_at?: string
}

// ============================================
// API RESPONSE TYPES
// ============================================

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  message?: string
  meta?: {
    page?: number
    limit?: number
    total?: number
    requestId?: string
  }
}

export interface PaginationParams {
  page: number
  limit: number
  offset: number
}

// ============================================
// LOGGER TYPES
// ============================================

export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal'

export interface LogEntry {
  timestamp: string
  level: LogLevel
  message: string
  requestId?: string
  method?: string
  path?: string
  statusCode?: number
  duration?: number
  userId?: number
  propertyId?: number
  error?: {
    name: string
    message: string
    stack?: string
  }
  meta?: Record<string, any>
}
