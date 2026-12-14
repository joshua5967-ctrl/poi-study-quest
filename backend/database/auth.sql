CREATE TABLE IF NOT EXISTS login_limits (
  bucket TEXT PRIMARY KEY,
  until_at INTEGER NOT NULL,
  hits INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS expired_limits ON login_limits(until_at);
