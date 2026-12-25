-- পাইকারি পণ্যে রঙের ধরন: random (র‍্যান্ডম, নামগুলো শুধু লেখা) | single (এক রং) | pick (রং বেছে নেওয়া যায়) | none (রং লেখা লাগে না)
ALTER TABLE wholesale_rules ADD COLUMN color_mode TEXT NOT NULL DEFAULT 'random';
ALTER TABLE wholesale_rules ADD COLUMN colors TEXT;
