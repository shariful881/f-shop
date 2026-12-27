-- পণ্যভিত্তিক ফ্রি ডেলিভারি: অর্ডারের সব পণ্য ফ্রি হলে ডেলিভারি চার্জ ৳০
ALTER TABLE products ADD COLUMN free_delivery INTEGER NOT NULL DEFAULT 0;
