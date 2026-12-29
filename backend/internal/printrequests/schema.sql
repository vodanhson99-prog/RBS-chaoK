CREATE TABLE IF NOT EXISTS print_settings (id INTEGER PRIMARY KEY CHECK(id=1), accepting INTEGER NOT NULL CHECK(accepting IN (0,1)));
INSERT OR IGNORE INTO print_settings(id,accepting) VALUES(1,0);
CREATE TABLE IF NOT EXISTS print_deliveries (request_id TEXT PRIMARY KEY REFERENCES print_requests(id), delivered_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE TABLE IF NOT EXISTS print_payments (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  selection TEXT NOT NULL,
  method TEXT NOT NULL CHECK(method IN ('cash','transfer')),
  amount_vnd INTEGER NOT NULL CHECK(amount_vnd > 0)
);
CREATE TABLE IF NOT EXISTS print_requests (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  kind TEXT NOT NULL CHECK(kind IN ('original','sticker')),
  digest TEXT NOT NULL,
  jpeg BLOB,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','approved','discarded')),
  payment_id TEXT REFERENCES print_payments(id),
  CHECK((status='approved') = (payment_id IS NOT NULL)),
  UNIQUE(session_id,kind,digest)
);
