-- পাইকারি (B2B) দোকান: নিবন্ধিত দোকানদার, তাদের সেশন ও কার্ট, পণ্যের সর্বনিম্ন পিস আর দামের ধাপ।
-- শুধু যে কাস্টম থিমের meta-তে wholesale: true সেখানে ব্যবহার হয়; অন্য দোকানে টেবিলগুলো ফাঁকা থাকে।
CREATE TABLE buyers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  shop_type TEXT,
  district TEXT,
  address TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT 'outside',
  status TEXT NOT NULL DEFAULT 'active',   -- active | blocked
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_login_at TEXT
);
CREATE TABLE buyer_sessions (
  id TEXT PRIMARY KEY,                      -- টোকেনের sha256
  buyer_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX idx_buyer_sessions_buyer ON buyer_sessions(buyer_id);
-- variant_id 0 = সাইজ/রং ছাড়া পণ্য
CREATE TABLE buyer_cart (
  buyer_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  variant_id INTEGER NOT NULL DEFAULT 0,
  qty INTEGER NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (buyer_id, product_id, variant_id)
);
CREATE TABLE wholesale_rules (
  product_id INTEGER PRIMARY KEY,
  moq INTEGER NOT NULL DEFAULT 1,
  tiers_json TEXT
);
ALTER TABLE orders ADD COLUMN buyer_id INTEGER;
CREATE INDEX idx_orders_buyer ON orders(buyer_id);
