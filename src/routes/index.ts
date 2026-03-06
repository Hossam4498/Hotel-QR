/**
 * Route Module Barrel Export
 * Central registry of all modular route files.
 * These routes run alongside the monolith - new features should be added here.
 */

export { default as authRoutes } from './auth'
export { default as guestRoutes } from './guest'
export { default as vendorRoutes } from './vendor'
export { default as adminRoutes } from './admin'
export { default as superadminRoutes } from './superadmin'
export { default as bookingRoutes } from './booking'
export { default as restaurantRoutes } from './restaurant'
export { default as beachRoutes } from './beach'
export { default as digitalPassRoutes } from './digitalPass'
export { default as feedbackRoutes } from './feedback'
export { default as chatbotRoutes } from './chatbot'
export { default as healthRoutes } from './health'
