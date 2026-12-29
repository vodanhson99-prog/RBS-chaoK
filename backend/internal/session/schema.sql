CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  state TEXT NOT NULL DEFAULT 'empty' CHECK(state IN ('empty','staging','ready')),
  digest TEXT,
  token TEXT UNIQUE,
  issued_at INTEGER,
  CHECK ((state = 'empty') = (digest IS NULL)),
  CHECK (token IS NULL OR issued_at IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS drafts (
  id TEXT PRIMARY KEY REFERENCES sessions(id),
  slots INTEGER NOT NULL CHECK(slots IN (2,3,4,6)),
  invite TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  claimed TEXT CHECK(claimed IN ('phone','pc')),
  device TEXT,
  cancelled INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS draft_frames (
  draft_id TEXT PRIMARY KEY REFERENCES drafts(id),
  frame_id TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS capture_settings (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  short INTEGER NOT NULL CHECK(short IN (0,1))
);
CREATE TABLE IF NOT EXISTS draft_capture (
  draft_id TEXT PRIMARY KEY REFERENCES drafts(id),
  total INTEGER NOT NULL,
  epoch INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS draft_replacements (
  draft_id TEXT NOT NULL REFERENCES drafts(id),
  operation TEXT NOT NULL,
  idx INTEGER NOT NULL,
  prior BLOB NOT NULL,
  digest TEXT NOT NULL,
  PRIMARY KEY(draft_id, operation)
);
CREATE TABLE IF NOT EXISTS draft_sources (
  draft_id TEXT NOT NULL REFERENCES drafts(id),
  idx INTEGER NOT NULL,
  jpeg BLOB NOT NULL,
  PRIMARY KEY(draft_id, idx)
);
CREATE TABLE IF NOT EXISTS reissues (
  session_id TEXT NOT NULL REFERENCES sessions(id),
  operation TEXT NOT NULL,
  token_digest TEXT NOT NULL,
  PRIMARY KEY(session_id,operation)
);
