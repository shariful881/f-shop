-- শুধু ড্রিম দোলনা (SKU ধরে): নতুন ডিজাইনে ফর্মে শুধু নাম, মোবাইল, ঠিকানা (নোটের ঘর বন্ধ; সেটিংস থেকে চালু করা যায়), আর ১৮ ইঞ্চিতেও উচ্চতা (মোঃ, ৩১ ডিসেম্বর ২০২৬)।
INSERT INTO settings (key, value) SELECT 'show_note', '0' WHERE EXISTS (SELECT 1 FROM products WHERE sku = 'dolna127') ON CONFLICT (key) DO UPDATE SET value = '0';
UPDATE products SET features = REPLACE(features, 'ওজন নেয়: ৫০-৬০ কেজি', 'ওজন নেয়: ৫০-৬০ কেজি
উচ্চতা: ৬০ ইঞ্চি') WHERE sku IN ('dolna127', 'dolna129', 'dolna131', 'dolna132', 'dolna133') AND features NOT LIKE '%উচ্চতা:%';
