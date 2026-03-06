/**
 * Zod validation schemas for all API inputs.
 * Centralized validation layer to prevent invalid data from reaching the database.
 */

import { z } from 'zod'

// ============================================
// COMMON SCHEMAS
// ============================================

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID must be a positive integer'),
})

export const propertyIdSchema = z.object({
  property_id: z.coerce.number().int().positive('Property ID must be a positive integer'),
})

const safeString = (maxLen: number = 500) =>
  z.string().max(maxLen).transform((val) => val.trim())

const safeHtml = (maxLen: number = 10000) =>
  z.string().max(maxLen).transform((val) => val.trim())

// ============================================
// AUTH SCHEMAS
// ============================================

export const loginSchema = z.object({
  email: z.string().email('Invalid email address').max(254).transform(v => v.toLowerCase().trim()),
  password: z.string().min(1, 'Password is required').max(128),
  property_id: z.coerce.number().int().positive().optional(),
})

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
})

// ============================================
// USER MANAGEMENT SCHEMAS
// ============================================

export const createUserSchema = z.object({
  email: z.string().email().max(254).transform(v => v.toLowerCase().trim()),
  password: z.string().min(8).max(128),
  first_name: safeString(100),
  last_name: safeString(100),
  role: z.enum(['admin', 'staff', 'manager', 'front_desk']),
  property_id: z.coerce.number().int().positive(),
  role_id: z.coerce.number().int().positive().optional(),
})

export const updateUserSchema = z.object({
  email: z.string().email().max(254).transform(v => v.toLowerCase().trim()).optional(),
  first_name: safeString(100).optional(),
  last_name: safeString(100).optional(),
  role: z.enum(['admin', 'staff', 'manager', 'front_desk']).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
  role_id: z.coerce.number().int().positive().optional(),
})

// ============================================
// BOOKING SCHEMAS
// ============================================

export const createBookingSchema = z.object({
  guest_id: z.coerce.number().int().positive().optional(),
  property_id: z.coerce.number().int().positive(),
  activity_id: z.coerce.number().int().positive(),
  vendor_id: z.coerce.number().int().positive(),
  activity_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  activity_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Time must be HH:MM or HH:MM:SS'),
  num_participants: z.coerce.number().int().min(1).max(100).default(1),
  guest_name: safeString(200).optional(),
  guest_email: z.string().email().max(254).optional(),
  guest_phone: safeString(30).optional(),
  guest_notes: safeString(1000).optional(),
  payment_method: z.enum(['cash', 'card', 'pay_at_vendor', 'online']).optional(),
  room_number: safeString(20).optional(),
})

export const updateBookingStatusSchema = z.object({
  booking_status: z.enum(['pending', 'confirmed', 'completed', 'cancelled', 'no_show']),
  vendor_notes: safeString(1000).optional(),
})

// ============================================
// HOTEL OFFERINGS SCHEMAS
// ============================================

export const createOfferingSchema = z.object({
  property_id: z.coerce.number().int().positive(),
  offering_type: z.enum(['restaurant', 'event', 'spa', 'service', 'activity']),
  title_en: safeString(300),
  title_ar: safeString(300).optional(),
  short_description_en: safeString(500).optional(),
  short_description_ar: safeString(500).optional(),
  full_description_en: safeHtml(5000).optional(),
  full_description_ar: safeHtml(5000).optional(),
  price: z.coerce.number().min(0).optional(),
  currency: z.string().length(3).default('USD'),
  price_type: z.enum(['per_person', 'per_booking', 'free']).default('per_person'),
  duration_minutes: z.coerce.number().int().min(0).optional(),
  capacity: z.coerce.number().int().min(0).optional(),
  location: safeString(300).optional(),
  requires_booking: z.coerce.number().int().min(0).max(1).default(0),
  images: z.string().optional(),
  cuisine_type: safeString(100).optional(),
  meal_type: safeString(100).optional(),
  event_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  is_recurring: z.coerce.number().int().min(0).max(1).default(0),
  recurrence_days: z.string().optional(),
  status: z.enum(['active', 'inactive', 'draft']).default('active'),
})

export const updateOfferingSchema = createOfferingSchema.partial().omit({ property_id: true })

// ============================================
// DIGITAL PASS SCHEMAS
// ============================================

export const createDigitalPassSchema = z.object({
  property_id: z.coerce.number().int().positive(),
  primary_guest_name: safeString(200),
  guest_email: z.string().email().max(254).optional(),
  guest_phone: safeString(30).optional(),
  room_number: safeString(20).optional(),
  tier_id: z.coerce.number().int().positive().optional(),
  valid_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  valid_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  family_members: z.array(z.object({
    name: safeString(200),
    relationship: safeString(50).optional(),
  })).optional(),
  num_guests: z.coerce.number().int().min(1).max(20).default(1),
})

export const updateDigitalPassSchema = createDigitalPassSchema.partial().omit({ property_id: true })

// ============================================
// RESTAURANT SCHEMAS
// ============================================

export const createReservationSchema = z.object({
  offering_id: z.coerce.number().int().positive(),
  property_id: z.coerce.number().int().positive(),
  guest_name: safeString(200),
  guest_email: z.string().email().max(254).optional(),
  guest_phone: safeString(30).optional(),
  party_size: z.coerce.number().int().min(1).max(50),
  reservation_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservation_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  special_requests: safeString(1000).optional(),
  room_number: safeString(20).optional(),
  session_id: z.coerce.number().int().positive().optional(),
  table_id: z.coerce.number().int().positive().optional(),
})

export const createTableSchema = z.object({
  offering_id: z.coerce.number().int().positive(),
  table_number: safeString(20),
  capacity: z.coerce.number().int().min(1).max(50),
  table_type: z.enum(['indoor', 'outdoor', 'bar', 'private', 'vip']).default('indoor'),
  x_position: z.coerce.number().optional(),
  y_position: z.coerce.number().optional(),
  width: z.coerce.number().optional(),
  height: z.coerce.number().optional(),
  rotation: z.coerce.number().optional(),
  shape: z.enum(['rectangle', 'circle', 'square']).default('rectangle'),
  status: z.enum(['available', 'reserved', 'occupied', 'maintenance']).default('available'),
})

// ============================================
// BEACH BOOKING SCHEMAS
// ============================================

export const createBeachBookingSchema = z.object({
  property_id: z.coerce.number().int().positive(),
  spot_id: z.coerce.number().int().positive(),
  guest_name: safeString(200),
  guest_email: z.string().email().max(254).optional(),
  guest_phone: safeString(30).optional(),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time_slot: safeString(50).optional(),
  num_guests: z.coerce.number().int().min(1).max(10).default(1),
  room_number: safeString(20).optional(),
  special_requests: safeString(500).optional(),
})

// ============================================
// FEEDBACK & MOOD CHECK SCHEMAS
// ============================================

export const createFeedbackSchema = z.object({
  form_id: z.coerce.number().int().positive().optional(),
  property_id: z.coerce.number().int().positive(),
  guest_name: safeString(200).optional(),
  guest_email: z.string().email().max(254).optional(),
  guest_room: safeString(20).optional(),
  pass_reference: safeString(100).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  responses: z.record(z.any()).optional(),
  comment: safeString(5000).optional(),
})

export const moodCheckSchema = z.object({
  pass_reference: safeString(100),
  property_id: z.coerce.number().int().positive(),
  mood_rating: z.coerce.number().int().min(1).max(5),
  mood_category: z.enum(['excellent', 'good', 'neutral', 'poor', 'terrible']).optional(),
  comment: safeString(2000).optional(),
  areas_of_concern: z.array(z.string().max(100)).max(10).optional(),
})

// ============================================
// CHATBOT SCHEMAS
// ============================================

export const chatbotMessageSchema = z.object({
  property_id: z.coerce.number().int().positive(),
  message: z.string().min(1, 'Message cannot be empty').max(2000).transform(v => v.trim()),
  session_id: safeString(100).optional(),
  language: z.string().max(10).default('en'),
  pass_reference: safeString(100).optional(),
})

// ============================================
// VENDOR SCHEMAS
// ============================================

export const vendorLoginSchema = z.object({
  email: z.string().email().max(254).transform(v => v.toLowerCase().trim()),
  password: z.string().min(1).max(128),
})

export const vendorRegisterSchema = z.object({
  business_name: safeString(200),
  email: z.string().email().max(254).transform(v => v.toLowerCase().trim()),
  password: z.string().min(8).max(128),
  contact_person: safeString(200),
  phone: safeString(30).optional(),
  description_en: safeString(2000).optional(),
  category_id: z.coerce.number().int().positive().optional(),
})

export const createActivitySchema = z.object({
  category_id: z.coerce.number().int().positive(),
  title_en: safeString(300),
  title_ar: safeString(300).optional(),
  short_description_en: safeString(500).optional(),
  short_description_ar: safeString(500).optional(),
  full_description_en: safeHtml(5000).optional(),
  full_description_ar: safeHtml(5000).optional(),
  duration_minutes: z.coerce.number().int().min(1).max(1440),
  capacity_per_slot: z.coerce.number().int().min(1).max(1000).default(1),
  price: z.coerce.number().min(0),
  currency: z.string().length(3).default('USD'),
  price_type: z.enum(['per_person', 'per_group', 'per_booking']).default('per_person'),
  requirements: z.string().optional(),
  includes: z.string().optional(),
  images: z.string().optional(),
  status: z.enum(['active', 'draft', 'inactive']).default('active'),
})

// ============================================
// PROPERTY SETTINGS SCHEMAS
// ============================================

export const propertySettingsSchema = z.object({
  name: safeString(200).optional(),
  primary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  secondary_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  brand_logo_url: z.string().url().max(2000).optional(),
  default_language: z.string().max(10).optional(),
  supported_languages: z.string().optional(),
  currency: z.string().length(3).optional(),
  timezone: safeString(50).optional(),
  contact_email: z.string().email().max(254).optional(),
  contact_phone: safeString(30).optional(),
  address: safeString(500).optional(),
  tagline_en: safeString(300).optional(),
  tagline_ar: safeString(300).optional(),
})

// ============================================
// TIER & BENEFITS SCHEMAS
// ============================================

export const createTierSchema = z.object({
  property_id: z.coerce.number().int().positive(),
  tier_name: safeString(100),
  tier_level: z.coerce.number().int().min(0).max(100).default(0),
  description: safeString(1000).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  icon: safeString(50).optional(),
  daily_upgrade_price: z.coerce.number().min(0).optional(),
  status: z.enum(['active', 'inactive']).default('active'),
})

export const createBenefitSchema = z.object({
  benefit_category: z.enum(['dining', 'drinks', 'recreation', 'services', 'amenities']),
  benefit_type: safeString(100),
  title: safeString(200),
  description: safeString(1000).optional(),
  access_level: z.enum(['unlimited', 'limited', 'excluded']).default('unlimited'),
  quantity_limit: z.coerce.number().int().min(0).optional(),
  time_restriction: safeString(200).optional(),
  linked_venues: z.array(z.object({
    offering_id: z.coerce.number().int().positive(),
    cta_text: safeString(100).optional(),
    display_order: z.coerce.number().int().min(0).optional(),
  })).optional(),
})

// ============================================
// CUSTOM SECTIONS & INFO PAGES SCHEMAS
// ============================================

export const createCustomSectionSchema = z.object({
  property_id: z.coerce.number().int().positive(),
  section_title_en: safeString(200),
  section_title_ar: safeString(200).optional(),
  section_type: z.enum(['cards', 'list', 'gallery', 'text', 'banner']).default('cards'),
  content_en: safeHtml(10000).optional(),
  content_ar: safeHtml(10000).optional(),
  display_order: z.coerce.number().int().min(0).default(0),
  is_active: z.coerce.number().int().min(0).max(1).default(1),
})

export const createInfoPageSchema = z.object({
  property_id: z.coerce.number().int().positive(),
  page_key: z.string().regex(/^[a-z0-9-]+$/).max(50),
  title_en: safeString(200),
  title_ar: safeString(200).optional(),
  content_en: safeHtml(50000),
  content_ar: safeHtml(50000).optional(),
  icon: safeString(50).optional(),
  display_order: z.coerce.number().int().min(0).default(0),
  is_published: z.coerce.number().int().min(0).max(1).default(1),
})

// ============================================
// GUEST PASS LINK SCHEMA
// ============================================

export const linkPassSchema = z.object({
  pass_reference: safeString(100),
  property_id: z.coerce.number().int().positive(),
})

export const quickLookupSchema = z.object({
  room_number: safeString(20).optional(),
  email: z.string().email().max(254).optional(),
  property_id: z.coerce.number().int().positive(),
}).refine(
  (data) => data.room_number || data.email,
  { message: 'Either room_number or email must be provided' }
)

// ============================================
// TRANSLATION SCHEMA
// ============================================

export const translateSchema = z.object({
  text: z.string().min(1).max(10000),
  source_language: z.string().max(10).default('en'),
  target_language: z.string().max(10),
  context: safeString(500).optional(),
})

// ============================================
// HELPER: Validate and parse with nice error messages
// ============================================

export function validateBody<T>(schema: z.ZodSchema<T>, data: unknown): 
  { success: true; data: T } | { success: false; error: string; details: z.ZodIssue[] } {
  const result = schema.safeParse(data)
  if (result.success) {
    return { success: true, data: result.data }
  }
  
  const formattedErrors = result.error.issues.map(issue => {
    const path = issue.path.join('.')
    return path ? `${path}: ${issue.message}` : issue.message
  }).join('; ')
  
  return {
    success: false,
    error: `Validation failed: ${formattedErrors}`,
    details: result.error.issues,
  }
}

export function validateQuery<T>(schema: z.ZodSchema<T>, params: Record<string, string>): 
  { success: true; data: T } | { success: false; error: string; details: z.ZodIssue[] } {
  return validateBody(schema, params)
}
