-- ক্যাটাগরির নিজের লিংক আর সার্চের লেখা — পুরনো সাইটের লিংক হুবহু রাখা দোকানে (/categories/slug)
ALTER TABLE categories ADD COLUMN slug TEXT;
ALTER TABLE categories ADD COLUMN meta_title TEXT;
ALTER TABLE categories ADD COLUMN meta_description TEXT;
