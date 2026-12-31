-- বিজ্ঞাপনের ক্লিকের চিহ্ন (Google-এর gclid/gbraid/wbraid) — "gclid:<মান>"; Google অর্ডারটা চিনতে পারার কথা কিনা দেখতে, পরে কনফার্ম অর্ডার Google-এ পাঠাতে
ALTER TABLE orders ADD COLUMN click_id TEXT;
