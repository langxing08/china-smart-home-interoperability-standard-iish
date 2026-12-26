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

-- Plan rows mirror the pricing catalog (prices in USD cents). Three tiers,
-- per the owner's contract: Free $0; Basic (1 seat) $19/month, $190/year;
-- Pro (5 seats) $79/month, $790/year. Tier ids stay pro / pro-annual /
-- team / team-annual (what checkout, product metadata and the webhook
-- carry); only display names follow the contract (migration 0018). The
-- one-time draft-series-report was removed from the catalog (migration 0003);
-- the Worker reads these rows for /api/pay/plan.
INSERT OR REPLACE INTO plans (id, name, price_cents, billing_period, entitlements, active) VALUES
  ('free', 'Free reading', 0, NULL,
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":false,"changeAlerts":"email"}', 1),
  ('pro', 'Basic (1 seat)', 1900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of the five IISH mandatory draft parts","changeAlerts":"email","seats":1}', 1),
  ('pro-annual', 'Basic (1 seat)', 19000, 'year',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of the five IISH mandatory draft parts","changeAlerts":"email","seats":1}', 1),
  ('team', 'Pro (5 seats)', 7900, 'month',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of the five IISH mandatory draft parts","changeAlerts":"email","seats":5}', 1),
  ('team-annual', 'Pro (5 seats)', 79000, 'year',
   '{"fullClauseLibrary":true,"clauseLookup":true,"officialVsDraftNotes":true,"vsMatterComparison":true,"timeline":true,"gbTranslation":"full working translation of the five IISH mandatory draft parts","changeAlerts":"email","seats":5}', 1);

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
