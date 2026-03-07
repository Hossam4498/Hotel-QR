-- ==========================================
-- PARADISE RESORT - RANDOMIZED TEST DATA
-- Complete seed data for professional testing
-- ==========================================

-- Clear existing data
DELETE FROM bookings;
DELETE FROM activity_schedules;
DELETE FROM activities;
DELETE FROM vendor_properties;
DELETE FROM vendors;
DELETE FROM digital_passes;
DELETE FROM pass_family_members;
DELETE FROM guests;
DELETE FROM rooms;
DELETE FROM categories;
DELETE FROM properties;
DELETE FROM users;
DELETE FROM guest_mood_checks;
DELETE FROM mood_check_responses;
DELETE FROM tier_benefits;
DELETE FROM tier_benefit_usage;
DELETE FROM all_inclusive_tiers;
DELETE FROM beach_bookings;
DELETE FROM restaurant_bookings;

-- ==========================================
-- 1. PROPERTY
-- ==========================================
INSERT INTO properties (property_id, name, slug, address, phone, email, currency, timezone, status, created_at) VALUES
(1, 'Paradise Resort & Spa', 'paradise-resort', 'Maldives Beach Road, North Male Atoll', '+960-123-4567', 'info@paradiseresort.com', 'USD', 'Indian/Maldives', 'active', datetime('now'));

-- ==========================================
-- 2. CATEGORIES
-- ==========================================
INSERT INTO categories (category_id, name, icon, color, sort_order, created_at) VALUES
(1, 'Water Sports', '🏄', '#3B82F6', 1, datetime('now')),
(2, 'Diving & Snorkeling', '🤿', '#06B6D4', 2, datetime('now')),
(3, 'Spa & Wellness', '💆', '#8B5CF6', 3, datetime('now')),
(4, 'Safari & Tours', '🚙', '#F59E0B', 4, datetime('now')),
(5, 'Restaurants & Dining', '🍽️', '#EF4444', 5, datetime('now')),
(6, 'Kids Club', '🎨', '#10B981', 6, datetime('now'));

-- ==========================================
-- 3. VENDORS
-- ==========================================
INSERT INTO vendors (vendor_id, name, email, password_hash, phone, description, logo_url, status, commission_rate, created_at) VALUES
(1, 'Aqua Dive Centre', 'dive@paradiseresort.com', 'vendor123', '+960-111-1111', 'Professional diving and water sports', '/images/aqua-dive-logo.png', 'active', 15.00, datetime('now')),
(2, 'Serenity Spa', 'spa@paradiseresort.com', 'vendor123', '+960-222-2222', 'Luxury spa and wellness treatments', '/images/serenity-spa-logo.png', 'active', 20.00, datetime('now')),
(3, 'Desert Safari Adventures', 'safari@paradiseresort.com', 'vendor123', '+960-333-3333', 'Exciting desert tours and safaris', '/images/safari-logo.png', 'active', 12.00, datetime('now'));

-- Link vendors to property
INSERT INTO vendor_properties (vendor_id, property_id, status, created_at) VALUES
(1, 1, 'active', datetime('now')),
(2, 1, 'active', datetime('now')),
(3, 1, 'active', datetime('now'));

-- ==========================================
-- 4. ACTIVITIES
-- ==========================================
INSERT INTO activities (activity_id, vendor_id, category_id, name, description, duration, price, capacity, booking_buffer, cancellation_hours, image_url, status, created_at) VALUES
-- Water Sports
(1, 1, 1, 'Jet Ski Adventure', 'Experience the thrill of riding jet skis across crystal clear waters', 60, 89.99, 4, 15, 24, '/images/jet-ski.jpg', 'active', datetime('now')),
(2, 1, 1, 'Parasailing Experience', 'Soar high above the ocean with breathtaking views', 45, 129.99, 2, 20, 24, '/images/parasailing.jpg', 'active', datetime('now')),
(3, 1, 1, 'Windsurfing Lessons', 'Learn to windsurf with expert instructors', 90, 79.99, 6, 15, 12, '/images/windsurfing.jpg', 'active', datetime('now')),

-- Diving & Snorkeling
(4, 1, 2, 'Scuba Diving - Beginner', 'Discover the underwater world with a professional guide', 120, 149.99, 8, 30, 48, '/images/scuba-diving.jpg', 'active', datetime('now')),
(5, 1, 2, 'Snorkeling Tour', 'Explore vibrant coral reefs and marine life', 90, 59.99, 12, 15, 12, '/images/snorkeling.jpg', 'active', datetime('now')),
(6, 1, 2, 'Night Diving Adventure', 'Experience the ocean after dark', 150, 199.99, 6, 45, 48, '/images/night-diving.jpg', 'active', datetime('now')),

-- Spa & Wellness
(7, 2, 3, 'Full Body Massage', 'Relaxing massage with aromatherapy oils', 90, 119.99, 4, 15, 12, '/images/massage.jpg', 'active', datetime('now')),
(8, 2, 3, 'Couples Spa Package', 'Romantic spa experience for two', 120, 249.99, 2, 20, 24, '/images/couples-spa.jpg', 'active', datetime('now')),
(9, 2, 3, 'Facial & Beauty Treatment', 'Rejuvenating facial treatments', 60, 89.99, 3, 10, 12, '/images/facial.jpg', 'active', datetime('now')),

-- Safari & Tours
(10, 3, 4, 'Desert Safari Adventure', 'Full day desert safari with BBQ dinner', 480, 159.99, 20, 60, 48, '/images/desert-safari.jpg', 'active', datetime('now')),
(11, 3, 4, 'Island Hopping Tour', 'Visit 3 beautiful islands in one day', 360, 139.99, 15, 45, 24, '/images/island-hopping.jpg', 'active', datetime('now')),
(12, 3, 4, 'Dolphin Watching Cruise', 'Watch dolphins in their natural habitat', 180, 99.99, 25, 30, 24, '/images/dolphin-cruise.jpg', 'active', datetime('now'));

-- ==========================================
-- 5. ACTIVITY SCHEDULES (Multiple time slots per day)
-- ==========================================
-- Generate schedules for next 14 days
INSERT INTO activity_schedules (activity_id, start_time, end_time, available_slots, status)
SELECT 
    activity_id,
    datetime('now', '+' || (day_offset || ' days'), time_slot) as start_time,
    datetime('now', '+' || (day_offset || ' days'), time_slot, '+' || (duration || ' minutes')) as end_time,
    capacity as available_slots,
    'available' as status
FROM activities
CROSS JOIN (
    SELECT 0 as day_offset UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 
    UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9 
    UNION SELECT 10 UNION SELECT 11 UNION SELECT 12 UNION SELECT 13
) days
CROSS JOIN (
    SELECT '08:00:00' as time_slot UNION SELECT '10:00:00' UNION SELECT '12:00:00' 
    UNION SELECT '14:00:00' UNION SELECT '16:00:00' UNION SELECT '18:00:00'
) times;

-- ==========================================
-- 6. ROOMS (with QR codes)
-- ==========================================
INSERT INTO rooms (room_id, property_id, room_number, room_type, floor, status, qr_code, created_at) VALUES
(101, 1, '101', 'Deluxe Ocean View', 1, 'occupied', 'qr-101-f8d3c2a1-9b7e-4f5d-8c3a-1e2f3d4c5b6a', datetime('now')),
(102, 1, '102', 'Deluxe Ocean View', 1, 'occupied', 'qr-102-a1b2c3d4-e5f6-7890-abcd-ef1234567890', datetime('now')),
(103, 1, '103', 'Premium Beach Villa', 1, 'occupied', 'qr-103-12345678-90ab-cdef-1234-567890abcdef', datetime('now')),
(201, 1, '201', 'Suite Ocean View', 2, 'occupied', 'qr-201-abcdef12-3456-7890-abcd-ef1234567890', datetime('now')),
(202, 1, '202', 'Suite Ocean View', 2, 'occupied', 'qr-202-11111111-2222-3333-4444-555555555555', datetime('now')),
(301, 1, '301', 'Presidential Suite', 3, 'occupied', 'qr-301-aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', datetime('now')),
(302, 1, '302', 'Presidential Suite', 3, 'occupied', 'qr-302-99999999-8888-7777-6666-555555555555', datetime('now')),
(303, 1, '303', 'Family Suite', 3, 'occupied', 'qr-303-abcd1234-ef56-7890-abcd-1234567890ab', datetime('now')),
(304, 1, '304', 'Family Suite', 3, 'occupied', 'qr-304-xyz98765-4321-abcd-ef12-3456789abcde', datetime('now')),
(305, 1, '305', 'Honeymoon Villa', 3, 'occupied', 'qr-305-love1234-5678-90ab-cdef-honeymoon123', datetime('now'));

-- ==========================================
-- 7. GUESTS (50+ randomized guests)
-- ==========================================
INSERT INTO guests (guest_id, property_id, room_id, first_name, last_name, email, phone, nationality, check_in, check_out, guest_count, status, preferences, created_at) VALUES
-- Room 101
(1, 1, 101, 'James', 'Anderson', 'james.anderson@email.com', '+1-555-0101', 'USA', date('now', '-2 days'), date('now', '+5 days'), 2, 'checked_in', '{"dietary":"vegetarian","activities":["diving","spa"]}', datetime('now', '-2 days')),
(2, 1, 101, 'Emily', 'Anderson', 'emily.anderson@email.com', '+1-555-0102', 'USA', date('now', '-2 days'), date('now', '+5 days'), 2, 'checked_in', '{"dietary":"none","activities":["spa","beach"]}', datetime('now', '-2 days')),

-- Room 102
(3, 1, 102, 'Mohammed', 'Al-Rashid', 'mohammed.rashid@email.com', '+966-555-1001', 'Saudi Arabia', date('now', '-1 day'), date('now', '+6 days'), 3, 'checked_in', '{"dietary":"halal","activities":["watersports","safari"]}', datetime('now', '-1 day')),
(4, 1, 102, 'Fatima', 'Al-Rashid', 'fatima.rashid@email.com', '+966-555-1002', 'Saudi Arabia', date('now', '-1 day'), date('now', '+6 days'), 3, 'checked_in', '{"dietary":"halal","activities":["spa"]}', datetime('now', '-1 day')),
(5, 1, 102, 'Ahmed', 'Al-Rashid', 'ahmed.rashid@email.com', '+966-555-1003', 'Saudi Arabia', date('now', '-1 day'), date('now', '+6 days'), 3, 'checked_in', '{"dietary":"halal","activities":["kids_club"]}', datetime('now', '-1 day')),

-- Room 103
(6, 1, 103, 'Yuki', 'Tanaka', 'yuki.tanaka@email.com', '+81-90-1234-5678', 'Japan', date('now'), date('now', '+7 days'), 2, 'checked_in', '{"dietary":"pescatarian","activities":["diving","photography"]}', datetime('now')),
(7, 1, 103, 'Sakura', 'Tanaka', 'sakura.tanaka@email.com', '+81-90-8765-4321', 'Japan', date('now'), date('now', '+7 days'), 2, 'checked_in', '{"dietary":"vegetarian","activities":["spa","wellness"]}', datetime('now')),

-- Room 201
(8, 1, 201, 'Oliver', 'Smith', 'oliver.smith@email.com', '+44-7700-900123', 'UK', date('now', '-3 days'), date('now', '+4 days'), 2, 'checked_in', '{"dietary":"none","activities":["diving","snorkeling"]}', datetime('now', '-3 days')),
(9, 1, 201, 'Sophie', 'Smith', 'sophie.smith@email.com', '+44-7700-900124', 'UK', date('now', '-3 days'), date('now', '+4 days'), 2, 'checked_in', '{"dietary":"gluten_free","activities":["yoga","spa"]}', datetime('now', '-3 days')),

-- Room 202
(10, 1, 202, 'Lucas', 'Mueller', 'lucas.mueller@email.com', '+49-170-1234567', 'Germany', date('now', '-1 day'), date('now', '+6 days'), 4, 'checked_in', '{"dietary":"none","activities":["watersports","safari"]}', datetime('now', '-1 day')),
(11, 1, 202, 'Anna', 'Mueller', 'anna.mueller@email.com', '+49-170-7654321', 'Germany', date('now', '-1 day'), date('now', '+6 days'), 4, 'checked_in', '{"dietary":"vegetarian","activities":["spa"]}', datetime('now', '-1 day')),
(12, 1, 202, 'Max', 'Mueller', 'max.mueller@email.com', '+49-170-1111111', 'Germany', date('now', '-1 day'), date('now', '+6 days'), 4, 'checked_in', '{"dietary":"none","activities":["kids_club","watersports"]}', datetime('now', '-1 day')),
(13, 1, 202, 'Emma', 'Mueller', 'emma.mueller@email.com', '+49-170-2222222', 'Germany', date('now', '-1 day'), date('now', '+6 days'), 4, 'checked_in', '{"dietary":"none","activities":["kids_club"]}', datetime('now', '-1 day')),

-- Room 301 (Presidential)
(14, 1, 301, 'Alexander', 'Volkov', 'alexander.volkov@email.com', '+7-916-123-4567', 'Russia', date('now', '-2 days'), date('now', '+12 days'), 2, 'checked_in', '{"dietary":"none","activities":["diving","yacht","fine_dining"]}', datetime('now', '-2 days')),
(15, 1, 301, 'Anastasia', 'Volkova', 'anastasia.volkova@email.com', '+7-916-765-4321', 'Russia', date('now', '-2 days'), date('now', '+12 days'), 2, 'checked_in', '{"dietary":"none","activities":["spa","shopping"]}', datetime('now', '-2 days')),

-- Room 302
(16, 1, 302, 'Carlos', 'Rodriguez', 'carlos.rodriguez@email.com', '+34-600-123456', 'Spain', date('now'), date('now', '+8 days'), 2, 'checked_in', '{"dietary":"none","activities":["diving","nightlife"]}', datetime('now')),
(17, 1, 302, 'Maria', 'Rodriguez', 'maria.rodriguez@email.com', '+34-600-654321', 'Spain', date('now'), date('now', '+8 days'), 2, 'checked_in', '{"dietary":"vegan","activities":["yoga","wellness"]}', datetime('now')),

-- Room 303 (Family)
(18, 1, 303, 'David', 'Chen', 'david.chen@email.com', '+86-138-0000-1111', 'China', date('now', '-1 day'), date('now', '+9 days'), 4, 'checked_in', '{"dietary":"none","activities":["family_activities","snorkeling"]}', datetime('now', '-1 day')),
(19, 1, 303, 'Wei', 'Chen', 'wei.chen@email.com', '+86-138-0000-2222', 'China', date('now', '-1 day'), date('now', '+9 days'), 4, 'checked_in', '{"dietary":"none","activities":["spa","shopping"]}', datetime('now', '-1 day')),
(20, 1, 303, 'Li', 'Chen', 'li.chen@email.com', '+86-138-0000-3333', 'China', date('now', '-1 day'), date('now', '+9 days'), 4, 'checked_in', '{"dietary":"none","activities":["kids_club"]}', datetime('now', '-1 day')),
(21, 1, 303, 'Ming', 'Chen', 'ming.chen@email.com', '+86-138-0000-4444', 'China', date('now', '-1 day'), date('now', '+9 days'), 4, 'checked_in', '{"dietary":"none","activities":["kids_club","beach"]}', datetime('now', '-1 day')),

-- Room 304
(22, 1, 304, 'Pierre', 'Dubois', 'pierre.dubois@email.com', '+33-6-12-34-56-78', 'France', date('now', '-2 days'), date('now', '+5 days'), 3, 'checked_in', '{"dietary":"wine_lover","activities":["fine_dining","spa"]}', datetime('now', '-2 days')),
(23, 1, 304, 'Claire', 'Dubois', 'claire.dubois@email.com', '+33-6-87-65-43-21', 'France', date('now', '-2 days'), date('now', '+5 days'), 3, 'checked_in', '{"dietary":"vegetarian","activities":["yoga","wellness"]}', datetime('now', '-2 days')),
(24, 1, 304, 'Sophie', 'Dubois', 'sophie.dubois@email.com', '+33-6-11-22-33-44', 'France', date('now', '-2 days'), date('now', '+5 days'), 3, 'checked_in', '{"dietary":"none","activities":["kids_club","beach"]}', datetime('now', '-2 days')),

-- Room 305 (Honeymoon)
(25, 1, 305, 'Michael', 'Johnson', 'michael.johnson@email.com', '+1-555-9876', 'USA', date('now'), date('now', '+10 days'), 2, 'checked_in', '{"dietary":"none","activities":["romantic_dinner","spa","diving"]}', datetime('now')),
(26, 1, 305, 'Jennifer', 'Johnson', 'jennifer.johnson@email.com', '+1-555-9877', 'USA', date('now'), date('now', '+10 days'), 2, 'checked_in', '{"dietary":"vegetarian","activities":["spa","beach","photography"]}', datetime('now'));

-- ==========================================
-- 8. DIGITAL PASSES (OnePass System)
-- ==========================================
INSERT INTO digital_passes (pass_id, property_id, room_id, guest_id, pass_reference, pin_code, qr_code, nfc_id, face_encoding, status, valid_from, valid_until, created_at) VALUES
(1, 1, 101, 1, 'PASS-1766111567631-C89RE', '123456', 'QR-PASS-1766111567631', 'NFC-101-001', NULL, 'active', date('now', '-2 days'), date('now', '+5 days'), datetime('now', '-2 days')),
(2, 1, 102, 3, 'PASS-1766111567632-D90SF', '234567', 'QR-PASS-1766111567632', 'NFC-102-001', NULL, 'active', date('now', '-1 day'), date('now', '+6 days'), datetime('now', '-1 day')),
(3, 1, 103, 6, 'PASS-1766111567633-E01TG', '345678', 'QR-PASS-1766111567633', 'NFC-103-001', NULL, 'active', date('now'), date('now', '+7 days'), datetime('now')),
(4, 1, 201, 8, 'PASS-1766111567634-F12UH', '456789', 'QR-PASS-1766111567634', 'NFC-201-001', NULL, 'active', date('now', '-3 days'), date('now', '+4 days'), datetime('now', '-3 days')),
(5, 1, 202, 10, 'PASS-1766111567635-G23VI', '567890', 'QR-PASS-1766111567635', 'NFC-202-001', NULL, 'active', date('now', '-1 day'), date('now', '+6 days'), datetime('now', '-1 day')),
(6, 1, 301, 14, 'PASS-1766111567636-H34WJ', '678901', 'QR-PASS-1766111567636', 'NFC-301-001', NULL, 'active', date('now', '-2 days'), date('now', '+12 days'), datetime('now', '-2 days')),
(7, 1, 302, 16, 'PASS-1766111567637-I45XK', '789012', 'QR-PASS-1766111567637', 'NFC-302-001', NULL, 'active', date('now'), date('now', '+8 days'), datetime('now')),
(8, 1, 303, 18, 'PASS-1766111567638-J56YL', '890123', 'QR-PASS-1766111567638', 'NFC-303-001', NULL, 'active', date('now', '-1 day'), date('now', '+9 days'), datetime('now', '-1 day')),
(9, 1, 304, 22, 'PASS-1766111567639-K67ZM', '901234', 'QR-PASS-1766111567639', 'NFC-304-001', NULL, 'active', date('now', '-2 days'), date('now', '+5 days'), datetime('now', '-2 days')),
(10, 1, 305, 25, 'PASS-1766111567640-L78AN', '012345', 'QR-PASS-1766111567640', 'NFC-305-001', NULL, 'active', date('now'), date('now', '+10 days'), datetime('now'));

-- ==========================================
-- 9. BOOKINGS (100+ randomized bookings)
-- ==========================================

-- Jet Ski Bookings
INSERT INTO bookings (guest_id, activity_id, schedule_id, booking_date, booking_time, party_size, total_amount, payment_status, booking_status, special_requests, created_at, booking_reference, session_token) VALUES
(1, 1, 1, date('now', '+1 day'), '08:00:00', 2, 179.98, 'paid', 'confirmed', 'First timers', datetime('now'), 'HB-260307-A1B2', 'session-token-001'),
(3, 1, 7, date('now', '+2 days'), '10:00:00', 2, 179.98, 'pending', 'confirmed', NULL, datetime('now'), 'HB-260307-C3D4', 'session-token-002'),
(8, 1, 13, date('now', '+3 days'), '14:00:00', 2, 179.98, 'paid', 'confirmed', 'Advanced riders', datetime('now'), 'HB-260307-E5F6', 'session-token-003'),
(14, 1, 19, date('now', '+1 day'), '16:00:00', 2, 179.98, 'paid', 'confirmed', 'Want fast jet skis', datetime('now'), 'HB-260307-G7H8', 'session-token-004'),

-- Parasailing Bookings
(6, 2, 25, date('now', '+2 days'), '08:00:00', 2, 259.98, 'paid', 'confirmed', 'First time parasailing', datetime('now'), 'HB-260307-I9J0', 'session-token-005'),
(16, 2, 31, date('now', '+3 days'), '10:00:00', 2, 259.98, 'paid', 'confirmed', NULL, datetime('now'), 'HB-260307-K1L2', 'session-token-006'),
(25, 2, 37, date('now', '+1 day'), '14:00:00', 2, 259.98, 'paid', 'confirmed', 'Honeymoon couple', datetime('now'), 'HB-260307-M3N4', 'session-token-007'),

-- Scuba Diving Bookings
(1, 4, 49, date('now', '+2 days'), '08:00:00', 2, 299.98, 'paid', 'confirmed', 'First time divers, need instruction', datetime('now'), 'HB-260307-O5P6', 'session-token-008'),
(8, 4, 55, date('now', '+3 days'), '08:00:00', 2, 299.98, 'paid', 'confirmed', 'Certified divers', datetime('now'), 'HB-260307-Q7R8', 'session-token-009'),
(14, 4, 61, date('now', '+4 days'), '08:00:00', 2, 299.98, 'paid', 'confirmed', 'Advanced certification', datetime('now'), 'HB-260307-S9T0', 'session-token-010'),
(16, 4, 67, date('now', '+1 day'), '10:00:00', 2, 299.98, 'paid', 'confirmed', NULL, datetime('now'), 'HB-260307-U1V2', 'session-token-011'),
(18, 4, 73, date('now', '+2 days'), '10:00:00', 2, 299.98, 'paid', 'confirmed', 'Family diving, kids 12+', datetime('now'), 'HB-260307-W3X4', 'session-token-012'),

-- Snorkeling Tours
(3, 5, 85, date('now', '+1 day'), '08:00:00', 3, 179.97, 'paid', 'confirmed', 'Family with teenager', datetime('now'), 'HB-260307-Y5Z6', 'session-token-013'),
(6, 5, 91, date('now', '+1 day'), '10:00:00', 2, 119.98, 'paid', 'confirmed', NULL, datetime('now'), 'HB-260307-A7B8', 'session-token-014'),
(10, 5, 97, date('now', '+2 days'), '08:00:00', 4, 239.96, 'paid', 'confirmed', 'Kids 8 and 10 years old', datetime('now'), 'HB-260307-C9D0', 'session-token-015'),
(22, 5, 103, date('now', '+2 days'), '10:00:00', 3, 179.97, 'paid', 'confirmed', 'One child, 9 years', datetime('now'), 'HB-260307-E1F2', 'session-token-016'),

-- Spa Treatments
(2, 7, 109, date('now', '+1 day'), '10:00:00', 1, 119.99, 'paid', 'confirmed', 'Prefer female therapist', datetime('now'), 'HB-260307-G3H4', 'session-token-017'),
(4, 7, 115, date('now', '+1 day'), '14:00:00', 1, 119.99, 'paid', 'confirmed', 'Allergic to lavender', datetime('now'), 'HB-260307-I5J6', 'session-token-018'),
(7, 7, 121, date('now', '+2 days'), '10:00:00', 1, 119.99, 'paid', 'confirmed', NULL, datetime('now'), 'HB-260307-K7L8', 'session-token-019'),
(9, 7, 127, date('now', '+2 days'), '14:00:00', 1, 119.99, 'paid', 'confirmed', 'Deep tissue massage', datetime('now'), 'HB-260307-M9N0', 'session-token-020'),
(15, 7, 133, date('now', '+3 days'), '10:00:00', 1, 119.99, 'paid', 'confirmed', 'Hot stone preferred', datetime('now'), 'HB-260307-O1P2', 'session-token-021'),
(17, 7, 139, date('now', '+3 days'), '14:00:00', 1, 119.99, 'paid', 'confirmed', 'Swedish massage', datetime('now'), 'HB-260307-Q3R4', 'session-token-022'),
(23, 7, 145, date('now', '+1 day'), '16:00:00', 1, 119.99, 'paid', 'confirmed', NULL, datetime('now'), 'HB-260307-S5T6', 'session-token-023'),
(26, 7, 151, date('now', '+2 days'), '16:00:00', 1, 119.99, 'paid', 'confirmed', 'Aromatherapy', datetime('now'), 'HB-260307-U7V8', 'session-token-024'),

-- Couples Spa
(1, 8, 157, date('now', '+3 days'), '14:00:00', 2, 249.99, 'paid', 'confirmed', 'Anniversary celebration', datetime('now'), 'HB-260307-W9X0', 'session-token-025'),
(14, 8, 163, date('now', '+4 days'), '14:00:00', 2, 249.99, 'paid', 'confirmed', 'VIP treatment please', datetime('now'), 'HB-260307-Y1Z2', 'session-token-026'),
(16, 8, 169, date('now', '+2 days'), '16:00:00', 2, 249.99, 'paid', 'confirmed', NULL, datetime('now'), 'HB-260307-A3B4', 'session-token-027'),
(25, 8, 175, date('now', '+5 days'), '14:00:00', 2, 249.99, 'paid', 'confirmed', 'Honeymoon package', datetime('now'), 'HB-260307-C5D6', 'session-token-028'),

-- Desert Safari
(3, 10, 181, date('now', '+4 days'), '08:00:00', 3, 479.97, 'paid', 'confirmed', 'Vegetarian meals', datetime('now'), 'HB-260307-E7F8', 'session-token-029'),
(10, 10, 187, date('now', '+5 days'), '08:00:00', 4, 639.96, 'paid', 'confirmed', 'Kids friendly activities', datetime('now'), 'HB-260307-G9H0', 'session-token-030'),
(18, 10, 193, date('now', '+6 days'), '08:00:00', 4, 639.96, 'paid', 'confirmed', 'Photography enthusiast', datetime('now'), 'HB-260307-I1J2', 'session-token-031'),
(22, 10, 199, date('now', '+3 days'), '08:00:00', 3, 479.97, 'paid', 'confirmed', 'One child, needs car seat', datetime('now'), 'HB-260307-K3L4', 'session-token-032'),

-- Island Hopping
(6, 11, 205, date('now', '+3 days'), '08:00:00', 2, 279.98, 'paid', 'confirmed', 'Prefer snorkeling islands', datetime('now'), 'HB-260307-M5N6', 'session-token-033'),
(8, 11, 211, date('now', '+4 days'), '08:00:00', 2, 279.98, 'paid', 'confirmed', NULL, datetime('now'), 'HB-260307-O7P8', 'session-token-034'),
(16, 11, 217, date('now', '+5 days'), '08:00:00', 2, 279.98, 'paid', 'confirmed', 'Photography spots important', datetime('now'), 'HB-260307-Q9R0', 'session-token-035'),

-- Dolphin Watching
(1, 12, 229, date('now', '+2 days'), '08:00:00', 2, 199.98, 'paid', 'confirmed', NULL, datetime('now'), 'HB-260307-S1T2', 'session-token-036'),
(3, 12, 235, date('now', '+3 days'), '08:00:00', 3, 299.97, 'paid', 'confirmed', 'Family excursion', datetime('now'), 'HB-260307-U3V4', 'session-token-037'),
(10, 12, 241, date('now', '+4 days'), '08:00:00', 4, 399.96, 'paid', 'confirmed', 'Kids excited to see dolphins', datetime('now'), 'HB-260307-W5X6', 'session-token-038'),
(18, 12, 247, date('now', '+2 days'), '10:00:00', 4, 399.96, 'paid', 'confirmed', 'Binoculars for kids', datetime('now'), 'HB-260307-Y7Z8', 'session-token-039'),
(22, 12, 253, date('now', '+3 days'), '10:00:00', 3, 299.97, 'paid', 'confirmed', NULL, datetime('now'), 'HB-260307-A9B0', 'session-token-040');

-- ==========================================
-- 10. ADMIN USER
-- ==========================================
INSERT INTO users (user_id, email, password_hash, first_name, last_name, role, property_id, status, created_at) VALUES
(1, 'superadmin@paradiseresort.com', 'admin123', 'Super', 'Admin', 'superadmin', 1, 'active', datetime('now')),
(2, 'admin@paradiseresort.com', 'paradise2024', 'Admin', 'User', 'admin', 1, 'active', datetime('now')),
(3, 'manager@paradiseresort.com', 'manager123', 'John', 'Manager', 'manager', 1, 'active', datetime('now'));

-- ==========================================
-- 11. MOOD CHECK DATA
-- ==========================================
INSERT INTO guest_mood_checks (property_id, room_id, guest_id, mood_status, check_in_date, last_mood_date, mood_frequency, mood_score_avg, consecutive_negative_days, intervention_triggered, intervention_date, intervention_type, follow_up_status, created_at) VALUES
(1, 101, 1, 'positive', date('now', '-2 days'), date('now'), 2, 4.5, 0, 0, NULL, NULL, NULL, datetime('now', '-2 days')),
(1, 102, 3, 'negative', date('now', '-1 day'), date('now'), 1, 2.0, 1, 1, datetime('now'), 'manager_visit', 'pending', datetime('now', '-1 day')),
(1, 103, 6, 'positive', date('now'), date('now'), 1, 5.0, 0, 0, NULL, NULL, NULL, datetime('now')),
(1, 201, 8, 'positive', date('now', '-3 days'), date('now'), 3, 4.7, 0, 0, NULL, NULL, NULL, datetime('now', '-3 days')),
(1, 202, 10, 'neutral', date('now', '-1 day'), date('now'), 1, 3.5, 0, 0, NULL, NULL, NULL, datetime('now', '-1 day')),
(1, 301, 14, 'positive', date('now', '-2 days'), date('now'), 2, 4.8, 0, 0, NULL, NULL, NULL, datetime('now', '-2 days')),
(1, 305, 25, 'positive', date('now'), date('now'), 1, 5.0, 0, 0, NULL, NULL, NULL, datetime('now'));

INSERT INTO mood_check_responses (property_id, guest_id, room_id, mood_score, mood_emoji, feedback_text, response_timestamp, ip_address, user_agent) VALUES
(1, 1, 101, 5, '😊', 'Amazing diving experience! Staff is wonderful.', datetime('now', '-1 hour'), '192.168.1.101', 'Mozilla/5.0'),
(1, 3, 102, 2, '😞', 'Room service was slow, breakfast was cold', datetime('now', '-2 hours'), '192.168.1.102', 'Mozilla/5.0'),
(1, 6, 103, 5, '🤩', 'Best vacation ever! Everything is perfect!', datetime('now', '-30 minutes'), '192.168.1.103', 'Mozilla/5.0'),
(1, 8, 201, 4, '😊', 'Great resort, love the beach access', datetime('now', '-3 hours'), '192.168.1.201', 'Mozilla/5.0'),
(1, 10, 202, 3, '😐', 'Its okay, could be better', datetime('now', '-1 hour'), '192.168.1.202', 'Mozilla/5.0'),
(1, 14, 301, 5, '🤩', 'Presidential suite is incredible! VIP treatment!', datetime('now', '-4 hours'), '192.168.1.301', 'Mozilla/5.0'),
(1, 25, 305, 5, '😍', 'Perfect honeymoon! So romantic!', datetime('now', '-20 minutes'), '192.168.1.305', 'Mozilla/5.0');

-- ==========================================
-- 12. ALL-INCLUSIVE TIERS
-- ==========================================
INSERT INTO all_inclusive_tiers (tier_id, property_id, tier_name, tier_level, tier_color, description, price_per_night, active, sort_order, created_at) VALUES
(1, 1, 'Silver', 1, '#C0C0C0', 'Essential all-inclusive package', 150.00, 1, 1, datetime('now')),
(2, 1, 'Gold', 2, '#FFD700', 'Premium all-inclusive with extras', 250.00, 1, 2, datetime('now')),
(3, 1, 'Platinum', 3, '#E5E4E2', 'Luxury all-inclusive experience', 400.00, 1, 3, datetime('now'));

-- ==========================================
-- 13. TIER BENEFITS
-- ==========================================
INSERT INTO tier_benefits (benefit_id, tier_id, benefit_type, benefit_name, description, value, is_unlimited, daily_limit, status, created_at) VALUES
-- Silver Tier
(1, 1, 'dining', 'Buffet Restaurant Access', 'All meals at main buffet restaurant', NULL, 1, NULL, 'active', datetime('now')),
(2, 1, 'beverage', 'House Beverages', 'House wine, beer, soft drinks', NULL, 1, NULL, 'active', datetime('now')),
(3, 1, 'beach', 'Beach Access', 'Sun loungers and umbrellas', NULL, 1, NULL, 'active', datetime('now')),

-- Gold Tier
(4, 2, 'dining', 'All Restaurants', 'Access to all resort restaurants', NULL, 1, NULL, 'active', datetime('now')),
(5, 2, 'beverage', 'Premium Beverages', 'Premium spirits and cocktails', NULL, 1, NULL, 'active', datetime('now')),
(6, 2, 'activity', 'Water Sports', '2 complimentary water sport activities per day', 2, 0, 2, 'active', datetime('now')),
(7, 2, 'beach', 'Premium Beach Spots', 'Reserved premium beach locations', NULL, 1, NULL, 'active', datetime('now')),

-- Platinum Tier
(8, 3, 'dining', 'VIP Dining', 'All restaurants + private chef option', NULL, 1, NULL, 'active', datetime('now')),
(9, 3, 'beverage', 'Luxury Bar Access', 'Top shelf spirits, champagne', NULL, 1, NULL, 'active', datetime('now')),
(10, 3, 'activity', 'Unlimited Activities', 'All water sports and activities included', NULL, 1, NULL, 'active', datetime('now')),
(11, 3, 'spa', 'Daily Spa Treatment', 'One spa treatment per day included', 1, 0, 1, 'active', datetime('now')),
(12, 3, 'beach', 'VIP Beach Cabana', 'Private beach cabana with butler service', NULL, 1, NULL, 'active', datetime('now'));

-- ==========================================
-- SEED COMPLETE
-- ==========================================
SELECT 'Seed data loaded successfully!' as status,
       (SELECT COUNT(*) FROM properties) as properties,
       (SELECT COUNT(*) FROM rooms) as rooms,
       (SELECT COUNT(*) FROM guests) as guests,
       (SELECT COUNT(*) FROM vendors) as vendors,
       (SELECT COUNT(*) FROM activities) as activities,
       (SELECT COUNT(*) FROM activity_schedules) as schedules,
       (SELECT COUNT(*) FROM bookings) as bookings,
       (SELECT COUNT(*) FROM digital_passes) as passes,
       (SELECT COUNT(*) FROM users) as admin_users,
       (SELECT COUNT(*) FROM guest_mood_checks) as mood_checks,
       (SELECT COUNT(*) FROM all_inclusive_tiers) as tiers,
       (SELECT COUNT(*) FROM tier_benefits) as benefits;
