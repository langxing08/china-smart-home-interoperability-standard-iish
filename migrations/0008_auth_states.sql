-- Google sign-in hand-off state: the callback must present the same random
-- state the start route stored, so a forged callback cannot mint a session.
-- Rows are single-use and expire after 15 minutes (the start route also
-- prunes older rows on every write).
CREATE TABLE IF NOT EXISTS auth_states (
  id TEXT PRIMARY KEY,
  return_to TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
