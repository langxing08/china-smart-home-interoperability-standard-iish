-- The site's first-party event record: one row per visitor event the
-- measurement helper reports (owner-accounts.md, "Events"). id is
-- "evt_" + 16 lowercase hex written by the Worker's /api/_site/events.
-- occurred_at is the Worker's own time (ISO 8601), not the visitor's.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT,
  occurred_at TEXT NOT NULL,
  sid TEXT
);

CREATE INDEX IF NOT EXISTS idx_shipsite_events_name_time
  ON shipsite_events (name, occurred_at);
