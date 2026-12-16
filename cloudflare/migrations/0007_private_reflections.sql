-- Notes belong only to the journal entry. Never join these into public snapshots.
CREATE TABLE journal_reflections (
  id TEXT PRIMARY KEY,
  entry_id TEXT NOT NULL REFERENCES journal(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX journal_reflections_by_entry ON journal_reflections(entry_id,created_at);
