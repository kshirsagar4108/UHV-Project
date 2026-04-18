-- =============================================================
--  HopeFlow Charity & Crowdfunding Platform - Database Schema
--  Database: SQLite (hopeflow.db)
--  Author: HopeFlow Team
-- =============================================================

PRAGMA foreign_keys = ON;

-- -------------------------------------------------------------
-- USERS TABLE
-- Stores both donors and campaign organizers
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    email       TEXT    NOT NULL UNIQUE,
    password    TEXT    NOT NULL,          -- bcrypt hashed
    role        TEXT    NOT NULL DEFAULT 'donor',  -- 'donor' | 'organizer' | 'admin'
    avatar      TEXT,                      -- URL or emoji
    bio         TEXT,
    phone       TEXT,
    city        TEXT,
    is_verified INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- -------------------------------------------------------------
-- CAMPAIGNS TABLE
-- Core campaign data
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS campaigns (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    organizer_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title         TEXT    NOT NULL,
    description   TEXT    NOT NULL,
    category      TEXT    NOT NULL,   -- 'education'|'health'|'disaster'|'community'|'environment'
    goal_amount   REAL    NOT NULL,
    raised_amount REAL    NOT NULL DEFAULT 0.0,
    image_url     TEXT,
    status        TEXT    NOT NULL DEFAULT 'active',  -- 'active'|'completed'|'paused'|'expired'
    is_urgent     INTEGER NOT NULL DEFAULT 0,
    is_verified   INTEGER NOT NULL DEFAULT 0,
    deadline      TEXT    NOT NULL,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- -------------------------------------------------------------
-- DONATIONS TABLE
-- Records every donation transaction
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS donations (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_id     INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    donor_id        INTEGER REFERENCES users(id) ON DELETE SET NULL,
    donor_name      TEXT    NOT NULL DEFAULT 'Anonymous',
    donor_email     TEXT,
    amount          REAL    NOT NULL,
    message         TEXT,
    payment_method  TEXT    NOT NULL DEFAULT 'card',  -- 'card'|'upi'|'netbanking'
    transaction_id  TEXT    UNIQUE,
    status          TEXT    NOT NULL DEFAULT 'success', -- 'success'|'pending'|'failed'
    is_anonymous    INTEGER NOT NULL DEFAULT 0,
    created_at      TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- -------------------------------------------------------------
-- CAMPAIGN UPDATES TABLE
-- Organizers post updates / impact stories
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS campaign_updates (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    title       TEXT    NOT NULL,
    content     TEXT    NOT NULL,
    image_url   TEXT,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- -------------------------------------------------------------
-- CATEGORIES TABLE (lookup)
-- -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    slug  TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL,
    emoji TEXT NOT NULL
);

-- -------------------------------------------------------------
-- INDEXES for performance
-- -------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_campaigns_category    ON campaigns(category);
CREATE INDEX IF NOT EXISTS idx_campaigns_status      ON campaigns(status);
CREATE INDEX IF NOT EXISTS idx_campaigns_organizer   ON campaigns(organizer_id);
CREATE INDEX IF NOT EXISTS idx_donations_campaign    ON donations(campaign_id);
CREATE INDEX IF NOT EXISTS idx_donations_donor       ON donations(donor_id);
CREATE INDEX IF NOT EXISTS idx_users_email           ON users(email);

-- =============================================================
--  SEED DATA
-- =============================================================

-- Categories
INSERT OR IGNORE INTO categories (slug, label, emoji) VALUES
    ('education',   'Education',      '📚'),
    ('health',      'Healthcare',     '🏥'),
    ('disaster',    'Disaster Relief','🌊'),
    ('community',   'Community',      '🏘️'),
    ('environment', 'Environment',    '🌿');

-- Demo Users (passwords are bcrypt of 'password123')
INSERT OR IGNORE INTO users (name, email, password, role, city, bio) VALUES
    ('Priya Sharma',   'priya@example.com',   '$2b$12$dummy_hash_priya',   'organizer', 'Delhi',   'Education activist working for rural schools.'),
    ('Aditya Gupta',   'aditya@example.com',  '$2b$12$dummy_hash_aditya',  'organizer', 'Mumbai',  'Healthcare NGO founder, 10+ years experience.'),
    ('Ramesh Agarwal', 'ramesh@example.com',  '$2b$12$dummy_hash_ramesh',  'donor',     'Pune',    'Passionate about giving back to society.'),
    ('Fatima Khan',    'fatima@example.com',  '$2b$12$dummy_hash_fatima',  'organizer', 'Kolkata', 'Disaster relief coordinator across Eastern India.'),
    ('Neha Verma',     'neha@example.com',    '$2b$12$dummy_hash_neha',    'donor',     'Bangalore','Supporting causes in education and environment.');

-- Demo Campaigns
INSERT OR IGNORE INTO campaigns (organizer_id, title, description, category, goal_amount, raised_amount, is_urgent, is_verified, deadline) VALUES
    (1, 'Provide Quality Education to 500 Rural Children',
        'Help us build a fully-equipped school in Rajasthan and fund teacher salaries for 3 years. These children currently walk 8km daily to the nearest school.',
        'education', 1000000, 730000, 0, 1, date('now', '+30 days')),

    (2, 'Free Cancer Treatment for 50 Underprivileged Families',
        'Cover chemotherapy, surgery, and post-care costs for patients who cannot afford treatment. Every family deserves a fighting chance.',
        'health', 600000, 420000, 0, 1, date('now', '+25 days')),

    (4, 'Rebuild Schools in Flood-Hit Odisha',
        'Cyclone Sitrang destroyed 12 schools. Help us rebuild and bring 3,000 students back to class before the next academic year begins.',
        'disaster', 1200000, 850000, 1, 1, date('now', '+12 days')),

    (1, 'Digital Classrooms for 200 Rural Girls',
        'Install computers and teach coding to girls in Jharkhand remote villages. Breaking the digital divide one classroom at a time.',
        'education', 400000, 310000, 0, 1, date('now', '+18 days')),

    (2, 'Mobile Medical Clinics for Tribal Villages',
        'Bring doctors, diagnostics, and medicines to 15 tribal hamlets with zero healthcare access across Chhattisgarh.',
        'health', 800000, 520000, 0, 1, date('now', '+33 days')),

    (4, 'Plant 10,000 Trees Across Delhi NCR',
        'Combat air pollution by planting indigenous trees in depleted urban green zones. Each tree is tracked and reported.',
        'environment', 150000, 95000, 0, 1, date('now', '+40 days'));

-- Demo Donations
INSERT OR IGNORE INTO donations (campaign_id, donor_id, donor_name, amount, message, payment_method, transaction_id) VALUES
    (1, 3, 'Ramesh Agarwal', 2000, 'Keep up the great work!', 'upi',        'TXN_001_RAM'),
    (1, 5, 'Neha Verma',     1000, 'Education is the key.',   'card',       'TXN_002_NEH'),
    (2, 3, 'Ramesh Agarwal', 5000, 'Wishing a speedy recovery.', 'netbanking','TXN_003_RAM'),
    (3, 5, 'Neha Verma',     500,  'Stay strong Odisha!',     'upi',        'TXN_004_NEH'),
    (1, NULL,'Anonymous',    250,  NULL,                       'card',       'TXN_005_ANO');

-- Demo Campaign Updates
INSERT OR IGNORE INTO campaign_updates (campaign_id, title, content) VALUES
    (1, 'Foundation laid!',         'We have completed the foundation work for the new school building. Construction is on schedule!'),
    (1, '100 students enrolled',    'Thanks to your generosity, 100 children are already enrolled and attending temporary classes.'),
    (3, 'First school reopened',    'School #1 has been fully rebuilt. 250 students attended on the first day — emotional scenes all around.');
