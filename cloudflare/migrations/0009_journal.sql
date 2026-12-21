-- Preserve the six-column journal for deployments running the previous Worker.
CREATE TABLE IF NOT EXISTS journal_preferences (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
  enabled_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS journal_attributes (
  entry_id TEXT PRIMARY KEY REFERENCES journal(id) ON DELETE CASCADE,
  mood TEXT NOT NULL DEFAULT '',
  favorite INTEGER NOT NULL DEFAULT 0 CHECK(favorite IN (0,1)),
  recorded_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS journal_readings ON interpretations(account_id,saved_entry_id,status);
