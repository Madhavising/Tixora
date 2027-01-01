-- CREATE TABLE users (
--   id            SERIAL PRIMARY KEY,
--   name          VARCHAR(100) NOT NULL,
--   email         VARCHAR(254) NOT NULL UNIQUE,
--   password_hash TEXT,                 -- empty for GitHub-only users
--   github_id     TEXT UNIQUE,
--   role          TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin'))
-- );

-- -- one row per logged-in session, so logout really works
-- CREATE TABLE refresh_tokens (
--   id         UUID PRIMARY KEY,
--   user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
--   expires_at TIMESTAMPTZ NOT NULL
-- );


-- ==========================================
-- TicketHub Authentication Tables
-- ==========================================

-- 1. Users table
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash TEXT,
    github_id TEXT UNIQUE,
    role VARCHAR(20) NOT NULL DEFAULT 'user'
        CHECK (role IN ('user', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Refresh tokens table
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id UUID PRIMARY KEY,
    user_id BIGINT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id
ON refresh_tokens(user_id);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at
ON refresh_tokens(expires_at);


CREATE TABLE venues (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    name VARCHAR(200) NOT NULL,
    address VARCHAR(300) NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100),
    country VARCHAR(100) NOT NULL,
    postal_code VARCHAR(20),

    latitude NUMERIC(9,6),
    longitude NUMERIC(9,6),

    timezone VARCHAR(100) NOT NULL DEFAULT 'UTC',
    capacity INTEGER NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT venues_capacity_check
        CHECK (capacity > 0),

    CONSTRAINT venues_latitude_check
        CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),

    CONSTRAINT venues_longitude_check
        CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)
);


-- =====================================================
-- 3. EVENTS
-- Events organized at venues
-- =====================================================

CREATE TABLE events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    venue_id BIGINT NOT NULL,
    organizer_id BIGINT NOT NULL,

    title VARCHAR(200) NOT NULL,
    description TEXT,
    category VARCHAR(100),
    banner_url TEXT,

    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,

    sales_start_at TIMESTAMPTZ,
    sales_end_at TIMESTAMPTZ,

    price NUMERIC(12,2) NOT NULL DEFAULT 0,
    currency CHAR(3) NOT NULL DEFAULT 'INR',

    status VARCHAR(20) NOT NULL DEFAULT 'draft',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT events_venue_fk
        FOREIGN KEY (venue_id)
        REFERENCES venues(id)
        ON DELETE RESTRICT,

    CONSTRAINT events_organizer_fk
        FOREIGN KEY (organizer_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT events_price_check
        CHECK (price >= 0),

    CONSTRAINT events_date_check
        CHECK (ends_at > starts_at),

    CONSTRAINT events_sales_dates_check
        CHECK (
            sales_start_at IS NULL
            OR sales_end_at IS NULL
            OR sales_end_at > sales_start_at
        ),

    CONSTRAINT events_status_check
        CHECK (status IN ('draft', 'published', 'cancelled', 'completed'))
);


-- =====================================================
-- 4. SEATS
-- Numbered seats belonging to an event
-- =====================================================

CREATE TABLE seats (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    event_id BIGINT NOT NULL,

    section VARCHAR(50) NOT NULL,
    row_label VARCHAR(20) NOT NULL,
    seat_number VARCHAR(20) NOT NULL,

    seat_type VARCHAR(30) NOT NULL DEFAULT 'standard',
    price NUMERIC(12,2) NOT NULL,

    is_blocked BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT seats_event_fk
        FOREIGN KEY (event_id)
        REFERENCES events(id)
        ON DELETE RESTRICT,

    CONSTRAINT seats_price_check
        CHECK (price >= 0),

    CONSTRAINT seats_type_check
        CHECK (seat_type IN ('standard', 'premium', 'vip')),

    CONSTRAINT seats_event_location_unique
        UNIQUE (event_id, section, row_label, seat_number),

    -- Supports a composite foreign key from order_items.
    CONSTRAINT seats_id_event_unique
        UNIQUE (id, event_id)
);


-- =====================================================
-- 5. ORDERS
-- One checkout can contain multiple seats
-- =====================================================

CREATE TABLE orders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    user_id BIGINT NOT NULL,

    status VARCHAR(30) NOT NULL DEFAULT 'pending',

    subtotal_amount NUMERIC(12,2) NOT NULL,
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    amount NUMERIC(12,2) NOT NULL,

    currency CHAR(3) NOT NULL DEFAULT 'INR',

    expires_at TIMESTAMPTZ,
    paid_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT orders_user_fk
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE RESTRICT,

    CONSTRAINT orders_status_check
        CHECK (
            status IN (
                'pending',
                'confirmed',
                'paid',
                'cancelled',
                'expired',
                'refunded',
                'partially_refunded'
            )
        ),

    CONSTRAINT orders_amount_check
        CHECK (
            subtotal_amount >= 0
            AND discount_amount >= 0
            AND tax_amount >= 0
            AND amount >= 0
        ),

    CONSTRAINT orders_total_check
        CHECK (
            amount = subtotal_amount - discount_amount + tax_amount
        )
);


-- =====================================================
-- 6. ORDER ITEMS
-- Each row represents one seat in an order
-- =====================================================

CREATE TABLE order_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    order_id BIGINT NOT NULL,
    event_id BIGINT NOT NULL,
    seat_id BIGINT NOT NULL,

    price NUMERIC(12,2) NOT NULL,

    reservation_status VARCHAR(20) NOT NULL DEFAULT 'reserved',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT order_items_order_fk
        FOREIGN KEY (order_id)
        REFERENCES orders(id)
        ON DELETE RESTRICT,

    -- Ensures the selected seat belongs to the same event.
    CONSTRAINT order_items_seat_event_fk
        FOREIGN KEY (seat_id, event_id)
        REFERENCES seats(id, event_id)
        ON DELETE RESTRICT,

    CONSTRAINT order_items_price_check
        CHECK (price >= 0),

    CONSTRAINT order_items_reservation_status_check
        CHECK (
            reservation_status IN ('reserved', 'confirmed', 'released')
        ),

    CONSTRAINT order_items_order_seat_unique
        UNIQUE (order_id, seat_id)
);


-- CRITICAL:
-- One seat can have only one active reservation or booking.
-- Released seats can be booked again.

CREATE UNIQUE INDEX order_items_one_active_booking_per_seat
ON order_items (seat_id)
WHERE reservation_status IN ('reserved', 'confirmed');


-- =====================================================
-- 7. PAYMENTS
-- Multiple payment attempts can belong to one order
-- =====================================================

CREATE TABLE payments (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    order_id BIGINT NOT NULL,

    provider VARCHAR(50) NOT NULL,
    provider_payment_id VARCHAR(255),

    method VARCHAR(50),
    amount NUMERIC(12,2) NOT NULL,

    status VARCHAR(20) NOT NULL DEFAULT 'pending',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT payments_order_fk
        FOREIGN KEY (order_id)
        REFERENCES orders(id)
        ON DELETE RESTRICT,

    CONSTRAINT payments_amount_check
        CHECK (amount > 0),

    CONSTRAINT payments_status_check
        CHECK (
            status IN (
                'pending',
                'successful',
                'failed',
                'cancelled',
                'refunded'
            )
        )
);

CREATE UNIQUE INDEX payments_provider_reference_unique
ON payments (provider, provider_payment_id)
WHERE provider_payment_id IS NOT NULL;


-- =====================================================
-- 8. TICKETS
-- One issued ticket per purchased order item
-- =====================================================

CREATE TABLE tickets (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    order_item_id BIGINT NOT NULL UNIQUE,

    qr_code VARCHAR(255) NOT NULL UNIQUE,

    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    checked_in_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,

    CONSTRAINT tickets_order_item_fk
        FOREIGN KEY (order_item_id)
        REFERENCES order_items(id)
        ON DELETE RESTRICT
);


-- =====================================================
-- INDEXES FOR COMMON LOOKUPS
-- =====================================================

CREATE INDEX events_venue_id_index
ON events (venue_id);

CREATE INDEX events_organizer_id_index
ON events (organizer_id);

CREATE INDEX events_status_starts_at_index
ON events (status, starts_at);

CREATE INDEX seats_event_id_index
ON seats (event_id);

CREATE INDEX orders_user_created_at_index
ON orders (user_id, created_at DESC);

CREATE INDEX order_items_order_id_index
ON order_items (order_id);

CREATE INDEX order_items_event_id_index
ON order_items (event_id);

CREATE INDEX payments_order_id_index
ON payments (order_id);

-- Additional indexes for booking lifecycle, ticket management and public discovery.
CREATE INDEX IF NOT EXISTS tickets_order_item_id_index
ON tickets(order_item_id);

CREATE INDEX IF NOT EXISTS order_items_event_status_index
ON order_items(event_id, reservation_status);

CREATE INDEX IF NOT EXISTS events_published_starts_id_index
ON events(starts_at, id)
WHERE status = 'published';

CREATE INDEX IF NOT EXISTS venues_city_name_index
ON venues(city, name);
