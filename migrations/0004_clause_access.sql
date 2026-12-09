-- Draft-part access rights (a signed-in account's entitlements: a
-- subscription seat or a one-time purchase covering one draft part) and the
-- in-site draft-change alert feed (contract migrations 004/005; the sessions,
-- orders and plans tables already exist from earlier migrations).
CREATE TABLE IF NOT EXISTS entitlements (
  id TEXT PRIMARY KEY,
  account_id TEXT,
  kind TEXT,
  product TEXT,
  seats_total INTEGER,
  seats_used INTEGER,
  active_until TEXT
);
CREATE INDEX IF NOT EXISTS idx_ent_account ON entitlements(account_id);
CREATE TABLE IF NOT EXISTS shipsite_change_alerts (
  id TEXT PRIMARY KEY,
  clause_id TEXT,
  part TEXT,
  summary TEXT,
  noticed_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_alerts_clause ON shipsite_change_alerts(clause_id);
