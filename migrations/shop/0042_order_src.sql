-- অর্ডারের উৎস: google (Ads) / fb_ads / facebook (শুধু fbclid) / tiktok / search / youtube / direct / other / নিজের utm_source; src_campaign = utm_campaign
ALTER TABLE orders ADD COLUMN src TEXT;
ALTER TABLE orders ADD COLUMN src_campaign TEXT;
-- আগের অর্ডার: অর্ডারের পাতার লিংকের চিহ্ন বা Facebook-এর ক্লিক কুকি (fbc) থেকে যতটা বোঝা যায়
UPDATE orders SET src = 'google' WHERE src IS NULL AND (source_url LIKE '%gclid=%' OR source_url LIKE '%gbraid=%' OR source_url LIKE '%wbraid=%' OR source_url LIKE '%utm_source=google%' OR source_url LIKE '%utm_source=youtube%');
UPDATE orders SET src = 'tiktok' WHERE src IS NULL AND (source_url LIKE '%ttclid=%' OR source_url LIKE '%utm_source=tiktok%');
UPDATE orders SET src = 'fb_ads' WHERE src IS NULL AND (source_url LIKE '%utm_source=facebook%' OR source_url LIKE '%utm_source=fb%' OR source_url LIKE '%utm_source=ig%' OR source_url LIKE '%utm_source=instagram%');
UPDATE orders SET src = 'facebook' WHERE src IS NULL AND (source_url LIKE '%fbclid=%' OR fbc IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_orders_src ON orders(src, created_at);
