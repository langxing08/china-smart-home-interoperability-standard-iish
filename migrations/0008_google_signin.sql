-- Visitor accounts and sessions for Google sign-in (the owner's own client),
-- kept in this site's D1 (owner-accounts.md, "Sign-in"). shipsite_sessions is
-- the contract table: id is arbitrary, token_hash is the SHA-256 hex of the
-- shipsite_session cookie token, and a session is valid while expires_at is
-- in the future. shipsite_auth_states holds the one-time OAuth state/nonce
-- pairs for the code flow.
CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_sub TEXT NOT NULL,
  user_email TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_expiry ON shipsite_sessions (expires_at);

CREATE TABLE IF NOT EXISTS shipsite_accounts (
  user_sub TEXT PRIMARY KEY,
  email TEXT,
  name TEXT,
  picture TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_auth_states (
  state TEXT PRIMARY KEY,
  nonce TEXT NOT NULL,
  return_to TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_auth_states_expiry ON shipsite_auth_states (expires_at);
