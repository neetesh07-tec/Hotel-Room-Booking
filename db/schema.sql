-- Enable UUID generation extension (required for gen_random_uuid() function)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Users table: stores system users (both regular users and admins)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),  -- Unique user ID
  name VARCHAR(120) NOT NULL,                    -- User's full name
  email VARCHAR(255) NOT NULL UNIQUE,            -- User's email (unique for login)
  password_hash TEXT,                            -- Securely hashed password (nullable for Google users)
  google_id VARCHAR(255) UNIQUE,                 -- Google OAuth user ID (for Google login)
  role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')), -- User role: 'user' or 'admin'
  phone VARCHAR(40),                             -- Optional phone number
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), -- Account creation timestamp
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()  -- Last account update timestamp
);

-- Rooms table: stores all available hotel rooms
CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),         -- Unique room ID
  title VARCHAR(160) NOT NULL,                           -- Room name/title
  slug VARCHAR(180) NOT NULL UNIQUE,                     -- URL-friendly room identifier
  description TEXT NOT NULL,                             -- Detailed room description
  room_type VARCHAR(80) NOT NULL,                        -- Room category (e.g., "Deluxe", "Suite")
  price_per_night NUMERIC(10,2) NOT NULL CHECK (price_per_night >= 0), -- Price per night (USD)
  capacity INTEGER NOT NULL CHECK (capacity > 0),        -- Maximum number of guests allowed
  amenities TEXT[] NOT NULL DEFAULT '{}',                -- List of room amenities (array)
  is_available BOOLEAN NOT NULL DEFAULT TRUE,            -- Whether room is bookable
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),         -- Room creation timestamp
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()          -- Last room update timestamp
);

-- Room images table: stores photos for each room
CREATE TABLE IF NOT EXISTS room_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),         -- Unique image ID
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, -- Linked room (cascade delete)
  image_url TEXT NOT NULL,                               -- URL/path to image
  alt_text VARCHAR(180) NOT NULL,                        -- Accessibility alt text for image
  sort_order INTEGER NOT NULL DEFAULT 0,                 -- Display order of images
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()          -- Image upload timestamp
);

-- Bookings table: stores all room reservations
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),         -- Unique booking ID
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- Linked user
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT, -- Linked room (prevent deleting booked room)
  check_in DATE NOT NULL,                                -- Check-in date
  check_out DATE NOT NULL,                               -- Check-out date (must be after check-in)
  guests INTEGER NOT NULL CHECK (guests > 0),            -- Number of guests
  total_amount NUMERIC(10,2) NOT NULL CHECK (total_amount >= 0), -- Total booking cost
  status VARCHAR(30) NOT NULL DEFAULT 'pending_payment'  -- Booking status
    CHECK (status IN ('pending_payment', 'confirmed', 'expired', 'cancelled')),
  reserved_until TIMESTAMPTZ NOT NULL,                   -- Time until pending booking expires
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),         -- Booking creation timestamp
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),         -- Last booking update timestamp
  CHECK (check_out > check_in)                           -- Ensure valid date range
);

-- Payments table: stores payment records for bookings
CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),         -- Unique payment ID
  booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE, -- Linked booking (one per booking)
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),     -- Payment amount
  provider VARCHAR(80) NOT NULL DEFAULT 'demo',          -- Payment provider (e.g., "stripe", "demo")
  transaction_id VARCHAR(180),                           -- External provider's transaction ID
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'successful', 'failed', 'refunded')),
  paid_at TIMESTAMPTZ,                                   -- Timestamp when payment succeeded
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()          -- Payment record creation timestamp
);

-- Reviews table: stores user review text for rooms
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),         -- Unique review ID
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- Author of review
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, -- Reviewed room
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, -- Linked booking (must have stayed)
  comment TEXT NOT NULL,                                 -- Review text content
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),         -- Review creation timestamp
  UNIQUE (user_id, booking_id)                           -- One review per booking per user
);

-- Ratings table: stores star ratings for rooms (separated from reviews for easier queries)
CREATE TABLE IF NOT EXISTS ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),         -- Unique rating ID
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- Author of rating
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE, -- Rated room
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE, -- Linked booking
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5), -- Star rating (1-5)
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),         -- Rating creation timestamp
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),         -- Last rating update timestamp
  UNIQUE (user_id, booking_id)                           -- One rating per booking per user
);

-- Session table: stores user session data (for express-session with connect-pg-simple)
CREATE TABLE IF NOT EXISTS session (
  sid VARCHAR NOT NULL COLLATE "default",                -- Session ID (primary key)
  sess JSON NOT NULL,                                    -- Session data (JSON)
  expire TIMESTAMP(6) NOT NULL,                          -- Session expiration time
  CONSTRAINT session_pkey PRIMARY KEY (sid)
);

-- Create database indexes for performance optimization
CREATE INDEX IF NOT EXISTS idx_rooms_filters ON rooms (room_type, is_available, price_per_night);
CREATE INDEX IF NOT EXISTS idx_bookings_status_reserved ON bookings (status, reserved_until);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_room_dates ON bookings (room_id, check_in, check_out);
CREATE INDEX IF NOT EXISTS idx_session_expire ON session (expire);
