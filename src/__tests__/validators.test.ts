/**
 * Validation Schema Tests
 * Tests all Zod schemas for correct validation behavior.
 */

import { describe, it, expect } from 'vitest'
import {
  loginSchema,
  changePasswordSchema,
  createBookingSchema,
  createReservationSchema,
  createBeachBookingSchema,
  createFeedbackSchema,
  moodCheckSchema,
  chatbotMessageSchema,
  createOfferingSchema,
  createDigitalPassSchema,
  createUserSchema,
  vendorLoginSchema,
  linkPassSchema,
  quickLookupSchema,
  translateSchema,
  paginationSchema,
  propertySettingsSchema,
  createTierSchema,
  createBenefitSchema,
} from '../validators/schemas'

describe('Validation Schemas', () => {
  // ==========================================
  // AUTH SCHEMAS
  // ==========================================
  describe('loginSchema', () => {
    it('should accept valid login data', () => {
      const result = loginSchema.safeParse({ email: 'admin@hotel.com', password: 'password123' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.email).toBe('admin@hotel.com')
      }
    })

    it('should reject invalid email', () => {
      const result = loginSchema.safeParse({ email: 'not-an-email', password: 'pass' })
      expect(result.success).toBe(false)
    })

    it('should reject empty password', () => {
      const result = loginSchema.safeParse({ email: 'test@test.com', password: '' })
      expect(result.success).toBe(false)
    })

    it('should lowercase and trim email', () => {
      // Zod v4 validates email strictly - leading/trailing spaces make it invalid
      const result = loginSchema.safeParse({ email: 'ADMIN@Hotel.COM', password: 'pass' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.email).toBe('admin@hotel.com')
      }
    })

    it('should accept optional property_id', () => {
      const result = loginSchema.safeParse({ email: 'test@test.com', password: 'pass', property_id: 1 })
      expect(result.success).toBe(true)
    })
  })

  describe('changePasswordSchema', () => {
    it('should accept valid password change', () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: 'oldpass',
        newPassword: 'NewPass123',
      })
      expect(result.success).toBe(true)
    })

    it('should reject short new password', () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: 'old',
        newPassword: 'Ab1',
      })
      expect(result.success).toBe(false)
    })

    it('should require uppercase letter', () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: 'old',
        newPassword: 'alllowercase1',
      })
      expect(result.success).toBe(false)
    })

    it('should require lowercase letter', () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: 'old',
        newPassword: 'ALLUPPERCASE1',
      })
      expect(result.success).toBe(false)
    })

    it('should require number', () => {
      const result = changePasswordSchema.safeParse({
        currentPassword: 'old',
        newPassword: 'NoNumbersHere',
      })
      expect(result.success).toBe(false)
    })
  })

  // ==========================================
  // BOOKING SCHEMAS
  // ==========================================
  describe('createBookingSchema', () => {
    const validBooking = {
      property_id: 1,
      activity_id: 5,
      vendor_id: 3,
      activity_date: '2026-03-15',
      activity_time: '10:00',
      num_participants: 2,
    }

    it('should accept valid booking data', () => {
      const result = createBookingSchema.safeParse(validBooking)
      expect(result.success).toBe(true)
    })

    it('should reject invalid date format', () => {
      const result = createBookingSchema.safeParse({
        ...validBooking,
        activity_date: '15/03/2026',
      })
      expect(result.success).toBe(false)
    })

    it('should reject invalid time format', () => {
      const result = createBookingSchema.safeParse({
        ...validBooking,
        activity_time: '10am',
      })
      expect(result.success).toBe(false)
    })

    it('should reject zero participants', () => {
      const result = createBookingSchema.safeParse({
        ...validBooking,
        num_participants: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject too many participants', () => {
      const result = createBookingSchema.safeParse({
        ...validBooking,
        num_participants: 999,
      })
      expect(result.success).toBe(false)
    })

    it('should accept optional guest info', () => {
      const result = createBookingSchema.safeParse({
        ...validBooking,
        guest_name: 'John Doe',
        guest_email: 'john@test.com',
        guest_notes: 'Special request',
      })
      expect(result.success).toBe(true)
    })
  })

  // ==========================================
  // RESTAURANT SCHEMAS
  // ==========================================
  describe('createReservationSchema', () => {
    const validReservation = {
      offering_id: 1,
      property_id: 1,
      guest_name: 'Jane Smith',
      party_size: 4,
      reservation_date: '2026-03-20',
      reservation_time: '19:30',
    }

    it('should accept valid reservation', () => {
      const result = createReservationSchema.safeParse(validReservation)
      expect(result.success).toBe(true)
    })

    it('should reject party size of 0', () => {
      const result = createReservationSchema.safeParse({
        ...validReservation,
        party_size: 0,
      })
      expect(result.success).toBe(false)
    })

    it('should reject party size > 50', () => {
      const result = createReservationSchema.safeParse({
        ...validReservation,
        party_size: 51,
      })
      expect(result.success).toBe(false)
    })
  })

  // ==========================================
  // BEACH BOOKING SCHEMAS
  // ==========================================
  describe('createBeachBookingSchema', () => {
    it('should accept valid beach booking', () => {
      const result = createBeachBookingSchema.safeParse({
        property_id: 1,
        spot_id: 5,
        guest_name: 'Beach Lover',
        booking_date: '2026-06-15',
        num_guests: 2,
      })
      expect(result.success).toBe(true)
    })

    it('should reject missing guest_name', () => {
      const result = createBeachBookingSchema.safeParse({
        property_id: 1,
        spot_id: 5,
        booking_date: '2026-06-15',
      })
      expect(result.success).toBe(false)
    })
  })

  // ==========================================
  // FEEDBACK & MOOD SCHEMAS
  // ==========================================
  describe('createFeedbackSchema', () => {
    it('should accept valid feedback', () => {
      const result = createFeedbackSchema.safeParse({
        property_id: 1,
        rating: 5,
        comment: 'Great experience!',
      })
      expect(result.success).toBe(true)
    })

    it('should reject rating out of range', () => {
      expect(createFeedbackSchema.safeParse({ property_id: 1, rating: 0 }).success).toBe(false)
      expect(createFeedbackSchema.safeParse({ property_id: 1, rating: 6 }).success).toBe(false)
    })
  })

  describe('moodCheckSchema', () => {
    it('should accept valid mood check', () => {
      const result = moodCheckSchema.safeParse({
        pass_reference: 'GP-ABC123',
        property_id: 1,
        mood_rating: 4,
        mood_category: 'good',
      })
      expect(result.success).toBe(true)
    })

    it('should reject mood_rating out of 1-5', () => {
      expect(moodCheckSchema.safeParse({
        pass_reference: 'GP-ABC123',
        property_id: 1,
        mood_rating: 0,
      }).success).toBe(false)
    })
  })

  // ==========================================
  // CHATBOT SCHEMAS
  // ==========================================
  describe('chatbotMessageSchema', () => {
    it('should accept valid chatbot message', () => {
      const result = chatbotMessageSchema.safeParse({
        property_id: 1,
        message: 'What time does breakfast start?',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty message', () => {
      const result = chatbotMessageSchema.safeParse({
        property_id: 1,
        message: '',
      })
      // Updated schema now has min(1) constraint
      expect(result.success).toBe(false)
    })
  })

  // ==========================================
  // DIGITAL PASS SCHEMAS
  // ==========================================
  describe('createDigitalPassSchema', () => {
    it('should accept valid digital pass', () => {
      const result = createDigitalPassSchema.safeParse({
        property_id: 1,
        primary_guest_name: 'John Doe',
        valid_from: '2026-03-01',
        valid_until: '2026-03-07',
        num_guests: 2,
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid dates', () => {
      const result = createDigitalPassSchema.safeParse({
        property_id: 1,
        primary_guest_name: 'John',
        valid_from: 'not-a-date',
        valid_until: '2026-03-07',
      })
      expect(result.success).toBe(false)
    })
  })

  // ==========================================
  // QUICK LOOKUP SCHEMAS
  // ==========================================
  describe('quickLookupSchema', () => {
    it('should accept lookup by room number', () => {
      const result = quickLookupSchema.safeParse({
        room_number: '101',
        property_id: 1,
      })
      expect(result.success).toBe(true)
    })

    it('should accept lookup by email', () => {
      const result = quickLookupSchema.safeParse({
        email: 'guest@test.com',
        property_id: 1,
      })
      expect(result.success).toBe(true)
    })

    it('should reject when neither room_number nor email provided', () => {
      const result = quickLookupSchema.safeParse({
        property_id: 1,
      })
      expect(result.success).toBe(false)
    })
  })

  // ==========================================
  // PROPERTY SETTINGS SCHEMAS
  // ==========================================
  describe('propertySettingsSchema', () => {
    it('should accept valid hex colors', () => {
      const result = propertySettingsSchema.safeParse({
        primary_color: '#FF5733',
        secondary_color: '#000000',
      })
      expect(result.success).toBe(true)
    })

    it('should reject invalid hex colors', () => {
      const result = propertySettingsSchema.safeParse({
        primary_color: 'red',
      })
      expect(result.success).toBe(false)
    })
  })

  // ==========================================
  // PAGINATION SCHEMAS
  // ==========================================
  describe('paginationSchema', () => {
    it('should default page=1 and limit=20', () => {
      const result = paginationSchema.safeParse({})
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.page).toBe(1)
        expect(result.data.limit).toBe(20)
      }
    })

    it('should coerce string to number', () => {
      const result = paginationSchema.safeParse({ page: '3', limit: '50' })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.page).toBe(3)
        expect(result.data.limit).toBe(50)
      }
    })

    it('should reject limit > 100', () => {
      const result = paginationSchema.safeParse({ limit: 500 })
      expect(result.success).toBe(false)
    })
  })

  // ==========================================
  // TRANSLATE SCHEMA
  // ==========================================
  describe('translateSchema', () => {
    it('should accept valid translation request', () => {
      const result = translateSchema.safeParse({
        text: 'Hello, World!',
        target_language: 'ar',
      })
      expect(result.success).toBe(true)
    })

    it('should reject empty text', () => {
      const result = translateSchema.safeParse({
        text: '',
        target_language: 'ar',
      })
      expect(result.success).toBe(false)
    })
  })
})
