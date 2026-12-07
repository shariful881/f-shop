-- অর্ডারের সময় ক্রেতার আনুমানিক শহর (Cloudflare-এর IP থেকে) — অর্ডার তালিকায় ছোট করে দেখায়
ALTER TABLE orders ADD COLUMN geo_city TEXT;
