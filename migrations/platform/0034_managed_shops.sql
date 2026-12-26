-- কাস্টম ডেভেলপমেন্টের দোকান (ক্লায়েন্ট এককালীন/বছরের টাকা দিয়েছেন): ট্রায়াল, প্যাকেজ বা বিল নেই।
-- managed = 1 হলে managed_until (তারিখ, YYYY-MM-DD) পর্যন্ত চলে; তারিখ না থাকলে আনলিমিটেড।
ALTER TABLE shops ADD COLUMN managed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE shops ADD COLUMN managed_until TEXT;

-- এখনকার কাস্টম প্রজেক্টের দোকান (নমুনা বাদে) কাস্টম সার্ভিসে — ট্রায়াল/বিল মুছে "বাড়ন্ত" সুবিধা
UPDATE shops SET managed = 1, status = 'active', plan = 'grow', trial_ends_at = NULL, trial_orders_left = 0,
  next_bill_at = NULL, usage_reset_at = NULL, unpaid_until = NULL, low_balance_since = NULL, plan_next = NULL, cycle_next = NULL
WHERE status IN ('trial', 'active') AND deleted_at IS NULL
  AND id IN (SELECT shop_id FROM custom_projects WHERE shop_id IS NOT NULL AND key != 'namuna');
