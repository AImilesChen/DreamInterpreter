CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL REFERENCES visitors(id),
  expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS login_links (
  digest TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  visitor_id TEXT NOT NULL REFERENCES visitors(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE INDEX IF NOT EXISTS login_email_window ON login_links(email, created_at);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS journal (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  dream_date TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS journal_owner ON journal(account_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS interpretations (
  id TEXT PRIMARY KEY,
  client_key TEXT NOT NULL,
  visitor_id TEXT NOT NULL REFERENCES visitors(id),
  account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
  source_entry_id TEXT REFERENCES journal(id) ON DELETE SET NULL,
  saved_entry_id TEXT REFERENCES journal(id) ON DELETE CASCADE,
  quota_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('processing','ready','failed')),
  dream TEXT NOT NULL,
  output TEXT,
  model TEXT,
  usage TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  UNIQUE (visitor_id, client_key)
);
CREATE INDEX IF NOT EXISTS interpretation_quota ON interpretations(quota_key, status);
CREATE INDEX IF NOT EXISTS interpretation_owner ON interpretations(account_id, visitor_id, created_at);

CREATE TABLE IF NOT EXISTS subscriptions (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_ref TEXT UNIQUE,
  customer_ref TEXT,
  plan TEXT NOT NULL CHECK (plan IN ('monthly','annual')),
  status TEXT NOT NULL CHECK (status IN ('active','past_due','ended')),
  renews INTEGER NOT NULL,
  anchor_at INTEGER NOT NULL,
  period_end INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  request_key TEXT NOT NULL,
  plan TEXT NOT NULL CHECK (plan IN ('monthly','annual')),
  status TEXT NOT NULL CHECK (status IN ('pending','paid','canceled','failed')),
  provider TEXT NOT NULL,
  provider_ref TEXT UNIQUE,
  url TEXT,
  amount INTEGER NOT NULL,
  currency TEXT NOT NULL,
  agreement_version TEXT NOT NULL,
  consent_at INTEGER NOT NULL,
  UNIQUE (account_id, request_key)
);
CREATE UNIQUE INDEX IF NOT EXISTS single_pending_order ON orders(account_id) WHERE status='pending';
CREATE TABLE IF NOT EXISTS provider_events (
  event_id TEXT PRIMARY KEY,
  handled_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS support_requests (
  id TEXT PRIMARY KEY,
  account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
  visitor_id TEXT NOT NULL REFERENCES visitors(id),
  type TEXT NOT NULL,
  email TEXT,
  message TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS support_window ON support_requests(visitor_id, created_at);
CREATE TABLE IF NOT EXISTS staff_actions (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  scope TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
