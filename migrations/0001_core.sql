-- Caseweft initial operational schema (Cloudflare D1 / SQLite)
CREATE TABLE IF NOT EXISTS lead_enquiries (
  id TEXT PRIMARY KEY,
  company TEXT NOT NULL,
  work_email TEXT NOT NULL,
  role TEXT NOT NULL,
  region TEXT NOT NULL,
  monthly_volume TEXT NOT NULL DEFAULT '',
  problem TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewing','qualified','closed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_leads_created ON lead_enquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status ON lead_enquiries(status, created_at DESC);

CREATE TABLE IF NOT EXISTS lead_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  request_count INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS operator_audit (
  event_id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '{}'
);
