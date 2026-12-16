-- Temporary pictures inherit the reading's ownership and expiration.
CREATE TABLE guest_art (
  id TEXT PRIMARY KEY,
  reading_id TEXT NOT NULL REFERENCES interpretations(id) ON DELETE CASCADE,
  request_key TEXT NOT NULL,
  model TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('processing','ready','failed')),
  failure TEXT,
  image_data TEXT,
  stored_bytes INTEGER NOT NULL DEFAULT 0,
  UNIQUE(reading_id,request_key)
);
CREATE UNIQUE INDEX guest_art_slot ON guest_art(reading_id) WHERE status IN ('processing','ready');
CREATE INDEX guest_art_daily ON guest_art(created_at);

-- Moving a picture to the journal must not create a second billable attempt.
CREATE VIEW art_usage_all AS
  SELECT account_id,created_at,stored_bytes,status,quota_key FROM dream_art
  UNION ALL
  SELECT i.account_id,g.created_at,g.stored_bytes,g.status,'free'
    FROM guest_art g JOIN interpretations i ON i.id=g.reading_id;

CREATE TRIGGER keep_guest_art AFTER UPDATE OF saved_entry_id ON interpretations
WHEN OLD.saved_entry_id IS NULL AND NEW.saved_entry_id IS NOT NULL
BEGIN
  INSERT INTO dream_art(id,account_id,entry_id,entry_version,request_key,quota_key,style,model,created_at,consent_version,status,image_data,stored_bytes)
    SELECT g.id,NEW.account_id,j.id,j.updated_at,g.id,'free','auto',g.model,g.created_at,'guest-art-v1','ready',g.image_data,g.stored_bytes
    FROM guest_art g JOIN journal j ON j.id=NEW.saved_entry_id AND j.account_id=NEW.account_id
    WHERE g.reading_id=NEW.id AND g.status='ready';
  DELETE FROM guest_art WHERE reading_id=NEW.id AND status='ready';
END;
