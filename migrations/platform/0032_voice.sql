-- অটো কল আর দোকানের নিজস্ব নম্বর: লেনদেনের নতুন ধরন, নম্বরের তালিকা, সব কলের হিসাব (সুপার অ্যাডমিনের জন্য)
PRAGMA defer_foreign_keys = true;
CREATE TABLE ledger_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('topup', 'order_fee', 'monthly', 'trial_order', 'adjust', 'plan_order', 'overage', 'plan_change', 'domain_buy', 'domain_renew', 'domain_refund',
    'call_charge', 'number_setup', 'number_refund')),
  amount INTEGER NOT NULL,
  balance_after INTEGER,
  ref TEXT NOT NULL,
  note TEXT,
  applied INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (shop_id, type, ref)
);
INSERT INTO ledger_new (id, shop_id, type, amount, balance_after, ref, note, applied, created_at)
  SELECT id, shop_id, type, amount, balance_after, ref, note, applied, created_at FROM ledger;
DROP TABLE ledger;
ALTER TABLE ledger_new RENAME TO ledger;
CREATE INDEX IF NOT EXISTS idx_ledger_shop ON ledger(shop_id, id);
CREATE INDEX IF NOT EXISTS idx_ledger_type_created ON ledger(type, created_at);

-- দোকানের নিজস্ব (ডেডিকেটেড) নম্বর: দোকান চায় → এককালীন সেটআপ ফি কাটে → সুপার অ্যাডমিন নম্বর বসিয়ে চালু করে
CREATE TABLE voice_numbers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id TEXT NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  number TEXT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'active', 'rejected', 'released')),
  setup_fee INTEGER NOT NULL DEFAULT 0,
  forward_to TEXT,
  note TEXT,
  sip_user TEXT,        -- ব্রাউজারের ফোনের SIP অ্যাকাউন্ট (এই নম্বরে আসা কল ব্রাউজারে বাজে)
  sip_pass TEXT,
  requested_at TEXT NOT NULL DEFAULT (datetime('now')),
  activated_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_voice_numbers_shop ON voice_numbers(shop_id, status);
CREATE UNIQUE INDEX idx_voice_numbers_number ON voice_numbers(number) WHERE number IS NOT NULL AND status = 'active';

-- সব দোকানের কলের সারাংশ (চার্জ আর রিপোর্টের জন্য)
CREATE TABLE voice_calls (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shop_id TEXT NOT NULL,
  job_id INTEGER NOT NULL,
  order_no TEXT,
  phone TEXT,
  result TEXT,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  charge INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (shop_id, job_id)
);
CREATE INDEX idx_voice_calls_created ON voice_calls(created_at);
