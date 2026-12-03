-- ফ্রি প্ল্যান বন্ধ (মোঃ, ৩ ডিসেম্বর ২০২৬): প্যাকেজ ছাড়া দোকান এই সময় পর্যন্ত অর্ডার নিতে পারে, তারপর বন্ধ
ALTER TABLE shops ADD COLUMN unpaid_until TEXT;
-- এখনকার ফ্রি প্ল্যানের চালু দোকান: ৭ দিনের নোটিশ (ডেমো দোকান বাদ)
UPDATE shops SET unpaid_until = datetime('now', '+7 days'), next_bill_at = NULL
  WHERE status = 'active' AND plan = 'free' AND demo_niche IS NULL AND deleted_at IS NULL;
