-- কাস্টম ডিজাইনের ক্লায়েন্ট-প্রজেক্ট: কোন দোকানে কোন কাস্টম থিম (src/shop/custom-themes/<key>/)
-- status: design (বানানো চলছে) → review (ক্লায়েন্ট দেখছে) → live (দোকানে চালু) / paused (বন্ধ, মূল থিমে ফেরত)
CREATE TABLE IF NOT EXISTS custom_projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  client_name TEXT NOT NULL DEFAULT '',
  client_phone TEXT NOT NULL DEFAULT '',
  shop_id TEXT REFERENCES shops(id) ON DELETE SET NULL,
  package TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  paid INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'design' CHECK (status IN ('design', 'review', 'live', 'paused')),
  due_date TEXT,
  notes TEXT NOT NULL DEFAULT '',
  preview_token TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_custom_projects_shop ON custom_projects(shop_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_custom_projects_token ON custom_projects(preview_token);
