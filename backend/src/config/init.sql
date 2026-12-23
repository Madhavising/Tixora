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
