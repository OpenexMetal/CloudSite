CREATE TABLE IF NOT EXISTS rfqs (
  request_id TEXT PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  payload TEXT NOT NULL,
  files TEXT NOT NULL,
  download_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  due INTEGER NOT NULL,
  message_id TEXT,
  last_error TEXT
);
CREATE INDEX IF NOT EXISTS rfq_outbox ON rfqs(status, due);
