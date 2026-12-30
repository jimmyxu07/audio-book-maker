CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS export_uses (
  id TEXT PRIMARY KEY,
  export_id TEXT NOT NULL,
  user_sub TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL,
  user_sub TEXT,
  user_email TEXT,
  expires_at TEXT NOT NULL
);
