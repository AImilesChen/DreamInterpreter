CREATE TABLE rate_windows (
  key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY(key, window_start)
);
CREATE INDEX rate_window_expiry ON rate_windows(window_start);
