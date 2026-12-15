-- One specific session can consume a challenge. Subsequent batch statements
-- depend on the digest recorded by the winning claim.
ALTER TABLE login_links ADD COLUMN session_digest TEXT;
CREATE INDEX login_challenge_session ON login_links(session_digest);
