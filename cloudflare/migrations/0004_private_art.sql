CREATE TABLE dream_art (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  entry_id TEXT REFERENCES journal(id) ON DELETE SET NULL,
  entry_version INTEGER NOT NULL,
  request_key TEXT NOT NULL,
  quota_key TEXT NOT NULL,
  style TEXT NOT NULL,
  model TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  consent_version TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('processing','ready','failed','cancelled')),
  failure TEXT,
  image_data TEXT,
  stored_bytes INTEGER NOT NULL DEFAULT 0,
  UNIQUE(account_id,request_key)
);
CREATE INDEX art_entry ON dream_art(entry_id,created_at);
CREATE INDEX art_usage ON dream_art(account_id,quota_key,status);
CREATE INDEX art_daily ON dream_art(created_at);
CREATE UNIQUE INDEX art_inflight ON dream_art(account_id) WHERE status='processing';

-- Deleting a dream erases image bytes in the same transaction. Keep only
-- usage metadata so deletion cannot restore an already spent allowance.
CREATE TRIGGER erase_dream_art BEFORE DELETE ON journal
BEGIN
  UPDATE dream_art SET entry_id=NULL,image_data=NULL,stored_bytes=0,
    status=CASE WHEN status='processing' THEN 'cancelled' ELSE status END
    WHERE entry_id=OLD.id;
END;
