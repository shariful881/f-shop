-- কখন শিপড হলো (তালিকা এই সময়ে সাজাতে) আর ইনভয়েস/স্টিকার কখন প্রিন্ট হলো
ALTER TABLE orders ADD COLUMN shipped_at TEXT;
ALTER TABLE orders ADD COLUMN printed_at TEXT;
-- আগের শিপড অর্ডার: কুরিয়ারে পাঠানোর সময় (না থাকলে শেষ বদলের সময়); প্রিন্ট হয়ে গেছে ধরে নেওয়া, যাতে পুরোনোগুলোয় "প্রিন্ট বাকি" না দেখায়
UPDATE orders SET shipped_at = COALESCE(courier_sent_at, updated_at), printed_at = COALESCE(courier_sent_at, updated_at) WHERE status = 'shipped';
CREATE INDEX IF NOT EXISTS idx_orders_shipped ON orders(status, shipped_at);
