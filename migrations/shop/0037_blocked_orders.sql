-- অর্ডার সুরক্ষায় আটকানো অর্ডার অসম্পূর্ণ তালিকায় যায় — কেন আটকেছে
ALTER TABLE incomplete_orders ADD COLUMN block_reason TEXT;
