-- ============================================
-- COMPREHENSIVE SEED DATA FOR ALL FEATURES
-- Complete test data for professional testing
-- ============================================

-- Clean up existing data (optional - only for fresh start)
-- DELETE FROM bookings;
-- DELETE FROM activities;
-- DELETE FROM vendors;
-- DELETE FROM rooms;
-- DELETE FROM properties;

-- ============================================
-- 1. PROPERTIES (Hotels/Resorts)
-- ============================================

INSERT OR IGNORE INTO properties (property_id, name, slug, email, phone, address, city, country, primary_color, secondary_color, logo_url, status)
VALUES 
  (1, 'Paradise Resort & Spa', 'paradise-resort', 'info@paradiseresort.com', '+1-555-0100', '123 Beach Boulevard', 'Miami', 'USA', '#016e8f', '#014a5e', '/guestconnect-logo-transparent.png', 'active'),
  (2, 'Mountain View Lodge', 'mountain-view', 'info@mountainview.com', '+1-555-0200', '456 Alpine Road', 'Aspen', 'USA', '#2D5016', '#1A3009', NULL, 'active');

-- ============================================
-- 2. ROOMS (With QR Codes)
-- ============================================

INSERT OR IGNORE INTO rooms (room_id, room_number, room_type, floor, building, property_id, room_qr_code, status)
VALUES 
  -- Paradise Resort Rooms (30 rooms)
  (1, '101', 'standard', 1, 'Main', 1, 'qr-101-f8d3c2a1-9b7e-4f5d-8c3a-1e2f3d4c5b6a', 'available'),
  (2, '102', 'standard', 1, 'Main', 1, 'qr-102-b2e4d3c5-8a6f-4e7c-9d2b-3f4e5a6b7c8d', 'available'),
  (3, '103', 'deluxe', 1, 'Main', 1, 'qr-103-c3f5e4d6-9b7a-5f8d-ae3c-4g5f6b7c8d9e', 'available'),
  (4, '201', 'deluxe', 2, 'Main', 1, 'qr-201-d4g6f5e7-ac8b-6g9e-bf4d-5h6g7c8d9e0f', 'occupied'),
  (5, '202', 'suite', 2, 'Main', 1, 'qr-202-e5h7g6f8-bd9c-7h0f-cg5e-6i7h8d9e0f1g', 'available'),
  (6, '203', 'suite', 2, 'Main', 1, 'qr-203-f6i8h7g9-ce0d-8i1g-dh6f-7j8i9e0f1g2h', 'available'),
  (7, '301', 'penthouse', 3, 'Main', 1, 'qr-301-g7j9i8h0-df1e-9j2h-ei7g-8k9j0f1g2h3i', 'available'),
  (8, '302', 'penthouse', 3, 'Main', 1, 'qr-302-h8k0j9i1-eg2f-0k3i-fj8h-9l0k1g2h3i4j', 'available'),
  (9, '12', 'deluxe', 1, 'Main', 1, 'qr-12-a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', 'occupied'),
  (10, '305', 'suite', 3, 'Main', 1, 'qr-305-i9l1k0j2-fh3g-1l4j-gk9i-0m1l2h3i4j5k', 'occupied');

-- ============================================
-- 3. USERS (Admin, Staff, Vendors)
-- ============================================

INSERT OR IGNORE INTO users (user_id, email, password_hash, first_name, last_name, role, property_id, status)
VALUES 
  (1, 'vendor@paradise.com', 'vendor123', 'Vendor', 'User', 'vendor', 1, 'active'),
  (2, 'admin@paradiseresort.com', 'paradise2024', 'Admin', 'User', 'admin', 1, 'active'),
  (3, 'staff@paradise.com', 'staff123', 'Beach', 'Staff', 'staff', 1, 'active'),
  (4, 'restaurant@paradise.com', 'resto123', 'Restaurant', 'Manager', 'staff', 1, 'active');

-- ============================================
-- 4. CATEGORIES (Activity Types)
-- ============================================

INSERT OR IGNORE INTO categories (category_id, name_en, name_ar, icon, property_id)
VALUES 
  (1, 'Water Sports', 'الرياضات المائية', 'fa-water', 1),
  (2, 'Diving & Snorkeling', 'الغوص والغطس', 'fa-fish', 1),
  (3, 'Spa & Wellness', 'السبا والعافية', 'fa-spa', 1),
  (4, 'Safari & Tours', 'السفاري والجولات', 'fa-binoculars', 1),
  (5, 'Restaurants & Dining', 'المطاعم والطعام', 'fa-utensils', 1),
  (6, 'Kids Club', 'نادي الأطفال', 'fa-child', 1);

-- ============================================
-- 5. VENDORS (Activity Providers)
-- ============================================

INSERT OR IGNORE INTO vendors (vendor_id, vendor_name, contact_name, email, password_hash, phone, commission_rate, status)
VALUES 
  (1, 'Aqua Dive Centre', 'Mike Johnson', 'dive@paradiseresort.com', 'vendor123', '+1-555-1001', 15.00, 'active'),
  (2, 'Serenity Spa', 'Sarah Williams', 'spa@paradiseresort.com', 'vendor123', '+1-555-1002', 20.00, 'active'),
  (3, 'Desert Safari Adventures', 'Ahmed Hassan', 'safari@paradiseresort.com', 'vendor123', '+1-555-1003', 10.00, 'active'),
  (4, 'Paradise Watersports', 'John Smith', 'watersports@paradise.com', 'vendor123', '+1-555-1004', 12.00, 'active');

-- Link vendors to properties
INSERT OR IGNORE INTO vendor_properties (vendor_id, property_id, status)
VALUES 
  (1, 1, 'active'),
  (2, 1, 'active'),
  (3, 1, 'active'),
  (4, 1, 'active');

-- ============================================
-- 6. ACTIVITIES (Bookable Activities)
-- ============================================

INSERT OR IGNORE INTO activities (activity_id, vendor_id, category_id, property_id, title_en, title_ar, description_en, description_ar, price, duration_minutes, capacity, image_url, status)
VALUES 
  -- Diving Activities
  (1, 1, 2, 1, 'Beginner Diving Lesson', 'درس الغوص للمبتدئين', 'Perfect for first-time divers. Includes equipment and professional instructor.', 'مثالي لأول مرة الغواصين. يتضمن المعدات والمدرب المحترف.', 80.00, 180, 6, '/images/diving-beginner.jpg', 'active'),
  (2, 1, 2, 1, 'Advanced Dive Expedition', 'رحلة الغوص المتقدمة', 'Explore deep reefs and underwater caves. For certified divers only.', 'استكشاف الشعاب المرجانية العميقة والكهوف تحت الماء. للغواصين المعتمدين فقط.', 120.00, 240, 4, '/images/diving-advanced.jpg', 'active'),
  (3, 1, 2, 1, 'Coral Reef Snorkeling', 'الغطس في الشعاب المرجانية', 'Discover colorful marine life in shallow waters. Suitable for all ages.', 'اكتشف الحياة البحرية الملونة في المياه الضحلة. مناسب لجميع الأعمار.', 45.00, 120, 12, '/images/snorkeling.jpg', 'active'),
  
  -- Spa Activities
  (4, 2, 3, 1, 'Swedish Massage', 'تدليك سويدي', 'Relaxing full-body massage with aromatic oils.', 'تدليك الجسم الكامل الاسترخاء مع الزيوت العطرية.', 70.00, 60, 1, '/images/massage-swedish.jpg', 'active'),
  (5, 2, 3, 1, 'Hot Stone Therapy', 'العلاج بالأحجار الساخنة', 'Heated stones placed on body for deep relaxation.', 'أحجار ساخنة موضوعة على الجسم للاسترخاء العميق.', 90.00, 90, 1, '/images/hot-stone.jpg', 'active'),
  (6, 2, 3, 1, 'Couples Spa Package', 'باقة سبا للأزواج', 'Side-by-side massage for two in private suite.', 'تدليك جنبا إلى جنب لاثنين في جناح خاص.', 180.00, 120, 2, '/images/couples-spa.jpg', 'active'),
  
  -- Safari & Tours
  (7, 3, 4, 1, 'Sunset Desert Safari', 'سفاري الصحراء عند الغروب', 'Thrilling dune bashing followed by traditional dinner under stars.', 'مغامرة مثيرة على الكثبان الرملية تليها عشاء تقليدي تحت النجوم.', 65.00, 300, 20, '/images/desert-safari.jpg', 'active'),
  (8, 3, 4, 1, 'Quad Biking Adventure', 'مغامرة الدراجات الرباعية', 'Ride powerful ATVs through desert terrain.', 'ركوب الدراجات الرباعية القوية عبر الصحراء.', 55.00, 120, 10, '/images/quad-biking.jpg', 'active'),
  (9, 3, 4, 1, 'City Tour & Shopping', 'جولة المدينة والتسوق', 'Visit local markets, landmarks, and shopping districts.', 'زيارة الأسواق المحلية والمعالم ومناطق التسوق.', 40.00, 240, 30, '/images/city-tour.jpg', 'active'),
  
  -- Water Sports
  (10, 4, 1, 1, 'Jet Ski Adventure', 'مغامرة جت سكي', 'High-speed water adventure along the coast.', 'مغامرة مائية عالية السرعة على طول الساحل.', 75.00, 30, 2, '/images/jet-ski.jpg', 'active'),
  (11, 4, 1, 1, 'Parasailing Experience', 'تجربة الطيران المظلي', 'Soar above the ocean with breathtaking views.', 'حلق فوق المحيط مع مناظر خلابة.', 85.00, 15, 2, '/images/parasailing.jpg', 'active'),
  (12, 4, 1, 1, 'Kayak Rental (2 Hours)', 'استئجار قوارب الكاياك (ساعتان)', 'Explore coastline at your own pace.', 'استكشف الساحل بالسرعة التي تناسبك.', 30.00, 120, 8, '/images/kayak.jpg', 'active');

-- ============================================
-- 7. ACTIVITY SCHEDULES (Availability)
-- ============================================

-- Beginner Diving: Mon-Sat, Morning & Afternoon
INSERT OR IGNORE INTO activity_schedules (activity_id, day_of_week, start_time, end_time, available_slots)
VALUES 
  (1, 'Monday', '09:00', '12:00', 6),
  (1, 'Monday', '14:00', '17:00', 6),
  (1, 'Tuesday', '09:00', '12:00', 6),
  (1, 'Wednesday', '09:00', '12:00', 6),
  (1, 'Thursday', '09:00', '12:00', 6),
  (1, 'Friday', '09:00', '12:00', 6),
  (1, 'Saturday', '09:00', '12:00', 6);

-- Swedish Massage: Daily, Multiple slots
INSERT OR IGNORE INTO activity_schedules (activity_id, day_of_week, start_time, end_time, available_slots)
VALUES 
  (4, 'Monday', '10:00', '11:00', 1),
  (4, 'Monday', '14:00', '15:00', 1),
  (4, 'Monday', '16:00', '17:00', 1),
  (4, 'Tuesday', '10:00', '11:00', 1),
  (4, 'Wednesday', '10:00', '11:00', 1),
  (4, 'Thursday', '10:00', '11:00', 1),
  (4, 'Friday', '10:00', '11:00', 1);

-- Desert Safari: Daily Evening
INSERT OR IGNORE INTO activity_schedules (activity_id, day_of_week, start_time, end_time, available_slots)
VALUES 
  (7, 'Monday', '15:00', '20:00', 20),
  (7, 'Tuesday', '15:00', '20:00', 20),
  (7, 'Wednesday', '15:00', '20:00', 20),
  (7, 'Thursday', '15:00', '20:00', 20),
  (7, 'Friday', '15:00', '20:00', 20),
  (7, 'Saturday', '15:00', '20:00', 20),
  (7, 'Sunday', '15:00', '20:00', 20);

-- ============================================
-- 8. SAMPLE BOOKINGS (Test Data)
-- ============================================

INSERT OR IGNORE INTO bookings (booking_id, property_id, activity_id, guest_name, guest_email, guest_phone, room_number, activity_date, activity_time, num_participants, total_price, payment_method, payment_status, status, booking_reference)
VALUES 
  (1, 1, 1, 'Alia', 'alia@example.com', '+1-555-2001', '12', date('now', '+1 day'), '09:00', 2, 160.00, 'pay_at_venue', 'pending', 'confirmed', 'HB-260307-ABC1'),
  (2, 1, 4, 'John Smith', 'john@example.com', '+1-555-2002', '305', date('now'), '14:00', 1, 70.00, 'pay_at_venue', 'pending', 'confirmed', 'HB-260307-ABC2'),
  (3, 1, 7, 'Sarah Johnson', 'sarah@example.com', '+1-555-2003', '201', date('now', '+2 days'), '15:00', 4, 260.00, 'pay_at_venue', 'pending', 'pending', 'HB-260307-ABC3');

-- ============================================
-- 9. ONEPASS DIGITAL PASSES
-- ============================================

-- All-Inclusive Tiers
INSERT OR IGNORE INTO all_inclusive_tiers (tier_id, property_id, tier_name, tier_description, tier_color, tier_icon, daily_upgrade_price)
VALUES 
  (1, 1, 'Gold Tier', 'Premium all-inclusive experience with exclusive benefits', '#FFD700', 'fa-trophy', 50.00),
  (2, 1, 'Silver Tier', 'Standard all-inclusive package', '#C0C0C0', 'fa-medal', 30.00),
  (3, 1, 'Bronze Tier', 'Basic all-inclusive essentials', '#CD7F32', 'fa-award', 0.00);

-- Digital Passes
INSERT OR IGNORE INTO digital_passes (pass_id, property_id, pass_reference, primary_guest_name, guest_email, guest_phone, room_number, tier_id, valid_from, valid_until, pass_status, nfc_id, guest_pin, guest_access_token)
VALUES 
  (1, 1, 'PASS-1766111567631-C89RE', 'Alia', 'alia@example.com', '+1-555-2001', '12', 1, date('now', '-1 day'), date('now', '+6 days'), 'active', 'NFC-A1B2C3D4E5F6G7H8', '123456', 'token-alia-12345'),
  (2, 1, 'PASS-1766111567632-D90SF', 'John Smith', 'john@example.com', '+1-555-2002', '305', 1, date('now', '-2 days'), date('now', '+5 days'), 'active', 'NFC-B2C3D4E5F6G7H8I9', '234567', 'token-john-23456'),
  (3, 1, 'PASS-1766111567633-E01TG', 'Sarah Johnson', 'sarah@example.com', '+1-555-2003', '201', 2, date('now'), date('now', '+7 days'), 'active', 'NFC-C3D4E5F6G7H8I9J0', '345678', 'token-sarah-34567');

-- ============================================
-- 10. HOTEL OFFERINGS (For My Perfect Week)
-- ============================================

INSERT OR IGNORE INTO hotel_offerings (offering_id, property_id, category, title_en, description_en, price, duration, capacity, location, thumbnail_url, booking_required, status)
VALUES 
  -- Restaurants
  (1, 1, 'restaurants', 'Le Jardin Fine Dining', 'French-inspired cuisine in an elegant garden setting', 75.00, 120, 50, 'Garden Level', '/images/le-jardin.jpg', 1, 'active'),
  (2, 1, 'restaurants', 'Azure Beach Grill', 'Mediterranean seafood with ocean views', 60.00, 90, 80, 'Beachfront', '/images/azure-grill.jpg', 1, 'active'),
  (3, 1, 'restaurants', 'Sunrise Breakfast Buffet', 'International breakfast buffet', 25.00, 120, 200, 'Main Restaurant', '/images/breakfast.jpg', 0, 'active'),
  
  -- Spa Services
  (4, 1, 'spa', 'Couples Massage Package', 'Relaxing side-by-side massage for two', 180.00, 90, 2, 'Serenity Spa - Pool Level', '/images/couples-massage.jpg', 1, 'active'),
  (5, 1, 'spa', 'Facial Treatment', 'Rejuvenating facial with organic products', 85.00, 60, 1, 'Serenity Spa - Pool Level', '/images/facial.jpg', 1, 'active'),
  (6, 1, 'spa', 'Body Scrub & Wrap', 'Exfoliating treatment with mud wrap', 95.00, 75, 1, 'Serenity Spa - Pool Level', '/images/body-scrub.jpg', 1, 'active'),
  
  -- Activities
  (7, 1, 'activities', 'Snorkeling Tour', 'Guided snorkeling at coral reef', 40.00, 90, 15, 'Beach Dock', '/images/snorkel-tour.jpg', 1, 'active'),
  (8, 1, 'activities', 'Sunset Yoga Class', 'Beach yoga session at sunset', 0.00, 60, 20, 'Beach Pavilion', '/images/sunset-yoga.jpg', 0, 'active'),
  (9, 1, 'activities', 'Tennis Court Rental', 'Professional tennis court', 35.00, 60, 4, 'Sports Complex', '/images/tennis.jpg', 1, 'active'),
  
  -- Events
  (10, 1, 'events', 'Friday Beach BBQ Night', 'Live music and beach barbecue', 60.00, 180, 100, 'Main Beach', '/images/beach-bbq.jpg', 1, 'active'),
  (11, 1, 'events', 'Wine Tasting Evening', 'Premium wine selection with sommelier', 45.00, 120, 30, 'Le Jardin', '/images/wine-tasting.jpg', 1, 'active'),
  (12, 1, 'events', 'Poolside Movie Night', 'Family-friendly movie screening', 0.00, 120, 150, 'Main Pool', '/images/movie-night.jpg', 0, 'active');

-- ============================================
-- 11. ANALYTICS EVENTS (Sample Data)
-- ============================================

INSERT OR IGNORE INTO analytics_events (event_type, property_id, user_type, event_data)
VALUES 
  ('page_view', 1, 'guest', '{"page": "welcome", "room": "101"}'),
  ('activity_view', 1, 'guest', '{"activity_id": 1, "activity_name": "Beginner Diving"}'),
  ('booking_created', 1, 'guest', '{"booking_id": 1, "total": 160.00}'),
  ('qr_scan', 1, 'guest', '{"room": "12", "scan_type": "room_entry"}');

-- ============================================
-- VERIFICATION: Check Data Loaded
-- ============================================

SELECT 'Properties:' as table_name, COUNT(*) as count FROM properties
UNION ALL SELECT 'Rooms:', COUNT(*) FROM rooms
UNION ALL SELECT 'Users:', COUNT(*) FROM users
UNION ALL SELECT 'Vendors:', COUNT(*) FROM vendors
UNION ALL SELECT 'Activities:', COUNT(*) FROM activities
UNION ALL SELECT 'Bookings:', COUNT(*) FROM bookings
UNION ALL SELECT 'Digital Passes:', COUNT(*) FROM digital_passes
UNION ALL SELECT 'Hotel Offerings:', COUNT(*) FROM hotel_offerings;
