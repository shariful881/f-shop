-- অটো কল: অর্ডার এলে ক্রেতাকে কল — ১ কনফার্ম, ২ বাতিল, ০ দোকানে কথা। প্রতিটা চেষ্টা একটা কাজ (job)।
CREATE TABLE call_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,  -- টেস্ট কলে খালি
  phone TEXT NOT NULL,
  attempt INTEGER NOT NULL DEFAULT 1,
  kind TEXT NOT NULL DEFAULT 'order' CHECK (kind IN ('order', 'test')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'calling', 'done', 'cancelled')),
  due_at TEXT NOT NULL,
  provider_ref TEXT,
  result TEXT,            -- confirmed / cancelled / transfer / no_key / no_answer / busy / failed / skipped / low_balance
  digit TEXT,
  duration_sec INTEGER,
  charge INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_call_jobs_due ON call_jobs(status, due_at);
CREATE INDEX idx_call_jobs_order ON call_jobs(order_id, id);
-- অর্ডারের তালিকায় দেখানোর জন্য শেষ অবস্থা
ALTER TABLE orders ADD COLUMN call_status TEXT;
ALTER TABLE orders ADD COLUMN call_attempts INTEGER NOT NULL DEFAULT 0;

-- প্যানেলের ফোন (ব্রাউজার থেকে কল করা/ধরা): প্রতিটা কল একটা সারি
CREATE TABLE phone_calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  direction TEXT NOT NULL CHECK (direction IN ('out', 'in')),
  number TEXT NOT NULL,                  -- ক্রেতার নম্বর, 01XXXXXXXXX
  order_id INTEGER,
  user_id INTEGER,                       -- কে কল করল/ধরল
  user_name TEXT,
  status TEXT NOT NULL DEFAULT 'ringing' CHECK (status IN ('ringing', 'talking', 'ended')),
  result TEXT,                           -- talked / no_answer / busy / failed / missed / rejected
  answered_at TEXT, last_ping TEXT, ended_at TEXT,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  charge INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_phone_calls_number ON phone_calls(number, id);
