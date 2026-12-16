-- Unified public snapshots; legacy gallery IDs and all reactions remain valid.
-- A country on a pre-existing artwork is never consent to publish on Map.
CREATE TABLE shared_posts (
  id TEXT PRIMARY KEY,
  art_id TEXT UNIQUE REFERENCES dream_art(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL REFERENCES journal(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  title TEXT NOT NULL, story TEXT, reading TEXT, country TEXT,
  symbols TEXT NOT NULL, themes TEXT NOT NULL DEFAULT '[]',
  consent TEXT NOT NULL, submitted_at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','published','hidden')),
  review_reason TEXT, reviewed_at INTEGER, published_at INTEGER,
  in_gallery INTEGER NOT NULL DEFAULT 1 CHECK(in_gallery IN (0,1)),
  on_map INTEGER NOT NULL DEFAULT 0 CHECK(on_map IN (0,1)),
  gallery_country INTEGER NOT NULL DEFAULT 0,
  map_consent_at INTEGER, request_key TEXT,
  UNIQUE(account_id,request_key),
  CHECK(in_gallery=1 OR on_map=1),
  CHECK(in_gallery=0 OR art_id IS NOT NULL),
  CHECK(on_map=0 OR (country IS NOT NULL AND map_consent_at IS NOT NULL)),
  CHECK(art_id IS NOT NULL OR story IS NOT NULL OR reading IS NOT NULL)
);
CREATE UNIQUE INDEX one_map_post ON shared_posts(entry_id) WHERE on_map=1;
CREATE INDEX public_gallery ON shared_posts(in_gallery,status,published_at);
CREATE INDEX public_country ON shared_posts(on_map,status,country,published_at);
CREATE INDEX public_entries ON shared_posts(entry_id,account_id);
CREATE TABLE shared_likes (
  post_id TEXT NOT NULL REFERENCES shared_posts(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  PRIMARY KEY(post_id,account_id)
);
CREATE TABLE shared_reports (
  id TEXT NOT NULL UNIQUE,
  post_id TEXT NOT NULL REFERENCES shared_posts(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  reason TEXT NOT NULL, details TEXT NOT NULL, submitted_at INTEGER NOT NULL, resolved_at INTEGER,
  PRIMARY KEY(post_id,account_id)
);
CREATE INDEX shared_unresolved ON shared_reports(resolved_at,post_id);
INSERT INTO shared_posts(id,art_id,entry_id,account_id,title,story,reading,country,symbols,consent,submitted_at,status,review_reason,reviewed_at,published_at,gallery_country)
 SELECT id,art_id,entry_id,account_id,title,story,reading,country,symbols,consent,submitted_at,status,review_reason,reviewed_at,published_at,country IS NOT NULL FROM gallery_posts;
INSERT INTO shared_likes SELECT * FROM gallery_likes;
INSERT INTO shared_reports SELECT * FROM gallery_reports;

CREATE TABLE map_history (
  entry_id TEXT PRIMARY KEY REFERENCES journal(id) ON DELETE CASCADE,
  first_at INTEGER, held INTEGER NOT NULL DEFAULT 0
);
CREATE TRIGGER first_map_insert AFTER INSERT ON shared_posts WHEN NEW.on_map=1 AND NEW.status='published'
BEGIN
  INSERT INTO map_history(entry_id,first_at) VALUES(NEW.entry_id,NEW.published_at)
    ON CONFLICT(entry_id) DO UPDATE SET first_at=coalesce(first_at,excluded.first_at);
END;
CREATE TRIGGER first_map_update AFTER UPDATE ON shared_posts WHEN NEW.on_map=1 AND NEW.status='published'
BEGIN
  INSERT INTO map_history(entry_id,first_at) VALUES(NEW.entry_id,max(NEW.map_consent_at,NEW.published_at))
    ON CONFLICT(entry_id) DO UPDATE SET first_at=coalesce(first_at,excluded.first_at);
END;
CREATE TRIGGER shared_hold AFTER UPDATE OF status ON shared_posts
WHEN NEW.status='hidden' OR (NEW.status='pending' AND NEW.published_at IS NOT NULL)
BEGIN
  INSERT OR IGNORE INTO gallery_holds(art_id) SELECT NEW.art_id WHERE NEW.art_id IS NOT NULL;
  INSERT INTO map_history(entry_id,held) VALUES(NEW.entry_id,1) ON CONFLICT(entry_id) DO UPDATE SET held=1;
END;
CREATE TRIGGER shared_release AFTER UPDATE OF status ON shared_posts WHEN NEW.status='published'
BEGIN
  DELETE FROM gallery_holds WHERE art_id=NEW.art_id;
  UPDATE map_history SET held=0 WHERE entry_id=NEW.entry_id;
END;
CREATE TRIGGER shared_delete AFTER DELETE ON shared_posts
BEGIN
  DELETE FROM gallery_posts WHERE id=OLD.id;
END;
CREATE VIEW map_shares AS SELECT p.*,h.first_at FROM shared_posts p JOIN map_history h ON h.entry_id=p.entry_id
 WHERE p.on_map=1 AND p.status='published';
CREATE TABLE map_usage_daily (
  utc_day INTEGER PRIMARY KEY, loads INTEGER NOT NULL DEFAULT 0, requests INTEGER NOT NULL DEFAULT 0,
  fallbacks INTEGER NOT NULL DEFAULT 0, external_map_cost_usd INTEGER NOT NULL DEFAULT 0
);
