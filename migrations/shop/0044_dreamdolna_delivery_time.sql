-- শুধু ড্রিম দোলনার দোকান (SKU dolna127 দিয়ে চেনা): ডেলিভারির সময় ৩-৫ কার্যদিবস → ২-৩ দিন (মোঃ, ৩০ ডিসেম্বর ২০২৬)।
-- অন্য দোকানে কোনো সারি মেলে না। পরে দোকানদার সেটিংস থেকে বদলাতে পারবেন।
UPDATE settings SET value = '২-৩ দিন'
 WHERE key IN ('delivery_time_inside', 'delivery_time_outside') AND value = '৩-৫ কার্যদিবস'
   AND EXISTS (SELECT 1 FROM products WHERE sku = 'dolna127');
UPDATE pages SET content = REPLACE(content, '৩-৫ কার্যদিবসের মধ্যে', '২-৩ দিনের মধ্যে')
 WHERE slug = 'terms-and-condition' AND EXISTS (SELECT 1 FROM products WHERE sku = 'dolna127');
