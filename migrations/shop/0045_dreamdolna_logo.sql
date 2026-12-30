-- শুধু ড্রিম দোলনার দোকান (SKU dolna127): নতুন লোগো আর ফেভিকন (মোঃ বেছেছেন, ৩০ ডিসেম্বর ২০২৬)। আগেরটার ঠিকানা logo_before-এ থাকে।
INSERT OR IGNORE INTO settings (key, value) SELECT 'logo_before', value FROM settings WHERE key = 'logo' AND EXISTS (SELECT 1 FROM products WHERE sku = 'dolna127');
INSERT OR REPLACE INTO settings (key, value) SELECT 'logo', 'demo/dreamdolna-logo.svg' WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'dolna127');
INSERT OR REPLACE INTO settings (key, value) SELECT 'favicon', 'demo/dreamdolna-icon.png' WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'dolna127');
