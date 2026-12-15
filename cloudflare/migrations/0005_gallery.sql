-- A separate, opt-in snapshot. Images stay with the private journal entry.
CREATE TABLE gallery_posts (
  id TEXT PRIMARY KEY,
  art_id TEXT NOT NULL UNIQUE REFERENCES dream_art(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL REFERENCES journal(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  country TEXT,
  story TEXT,
  reading TEXT,
  symbols TEXT NOT NULL,
  consent TEXT NOT NULL,
  review_reason TEXT,
  submitted_at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','published','hidden')),
  reviewed_at INTEGER,
  published_at INTEGER
);
CREATE INDEX gallery_feed ON gallery_posts(status,published_at);
CREATE INDEX gallery_owner ON gallery_posts(account_id);
CREATE INDEX gallery_entry ON gallery_posts(entry_id);
CREATE TABLE gallery_likes (
  post_id TEXT NOT NULL REFERENCES gallery_posts(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  PRIMARY KEY(post_id,account_id)
);
CREATE TABLE gallery_reports (
  id TEXT NOT NULL UNIQUE,
  post_id TEXT NOT NULL REFERENCES gallery_posts(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT NOT NULL,
  submitted_at INTEGER NOT NULL,
  resolved_at INTEGER,
  PRIMARY KEY(post_id,account_id)
);
CREATE INDEX gallery_unresolved ON gallery_reports(resolved_at,post_id);
-- Remember a moderation hold without retaining withdrawn public text.
CREATE TABLE gallery_holds (
  art_id TEXT PRIMARY KEY REFERENCES dream_art(id) ON DELETE CASCADE
);
CREATE TRIGGER gallery_hold AFTER UPDATE OF status ON gallery_posts
WHEN NEW.status='hidden' OR (NEW.status='pending' AND NEW.published_at IS NOT NULL)
BEGIN
  INSERT OR IGNORE INTO gallery_holds(art_id) VALUES(NEW.art_id);
END;
CREATE TRIGGER gallery_release AFTER UPDATE OF status ON gallery_posts
WHEN NEW.status='published'
BEGIN
  DELETE FROM gallery_holds WHERE art_id=NEW.art_id;
END;
