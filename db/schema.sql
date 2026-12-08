-- db/schema.sql: the site's full schema in one file, so a fresh D1 (the build
-- check's local smoke environment, a new database) gets every table. Idempotent:
-- every statement is CREATE ... IF NOT EXISTS / INSERT OR REPLACE, so applying it
-- over migrations/ changes nothing. The remote databases are migrated from
-- migrations/ (wrangler d1 migrations apply); this file and migrations/ must
-- stay in step — any new table goes in both.
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  email TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions (account_id);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  email TEXT,
  tier_id TEXT NOT NULL,
  status TEXT NOT NULL,
  amount_usd_cents INTEGER,
  provider TEXT,
  provider_order_id TEXT UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user_email ON orders (email);
CREATE INDEX IF NOT EXISTS idx_orders_provider_order ON orders (provider_order_id);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL,
  billing_period TEXT,
  entitlements TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  topic TEXT,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  ip_hash TEXT
);

CREATE TABLE IF NOT EXISTS alert_subscribers (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  alerts TEXT,
  unsub_token TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  confirmed_at INTEGER
);

-- Plan rows mirror the pricing contract (prices in USD cents, billing_period
-- null for the one-off report tier). The Worker reads these for /api/pay/plan.
INSERT OR REPLACE INTO plans (id, name, price_cents, billing_period, entitlements, active) VALUES
  ('free', 'Free reading', 0, NULL,
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":false,"draftSeriesReport":false,"changeAlerts":"email"}', 1),
  ('professional', 'Professional', 12900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of GB/T 46456","draftSeriesReport":false,"changeAlerts":"email"}', 1),
  ('team', 'Team', 49900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of GB/T 46456","draftSeriesReport":false,"changeAlerts":"email","seats":5}', 1),
  ('draft-series-report', 'Draft series report', 29900, NULL,
   '{"fullClauseLibrary":true,"gbTranslation":false,"draftSeriesReport":"part-by-part report on the draft series, delivered as PDF","changeAlerts":"email"}', 1);

-- shipsite_events: the site's first-party event record (see owner-accounts.md,
-- Events). Written by POST /api/_site/events (backend/api.mjs, handleEvents).
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_name_time
  ON shipsite_events (name, occurred_at);
