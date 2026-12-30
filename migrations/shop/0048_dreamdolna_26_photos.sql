-- শুধু ড্রিম দোলনার ৪টা ২৬ ইঞ্চি পণ্য (SKU ধরে): পুরো দোলনা আর তথ্যসহ নতুন ছবি প্রথমে, আগের প্রধান ছবি গ্যালারির শুরুতে (মোঃ, ৩১ ডিসেম্বর ২০২৬)
UPDATE products SET
  gallery_json = CASE WHEN COALESCE(image, '') = '' THEN gallery_json
    WHEN COALESCE(gallery_json, '') IN ('', '[]') THEN json_array(image)
    ELSE '[' || json_quote(image) || ',' || substr(trim(gallery_json), 2) END,
  image = 'demo/dreamdolna-26-blue.jpg'
 WHERE sku = 'dolna122' AND COALESCE(image, '') <> 'demo/dreamdolna-26-blue.jpg';
UPDATE products SET
  gallery_json = CASE WHEN COALESCE(image, '') = '' THEN gallery_json
    WHEN COALESCE(gallery_json, '') IN ('', '[]') THEN json_array(image)
    ELSE '[' || json_quote(image) || ',' || substr(trim(gallery_json), 2) END,
  image = 'demo/dreamdolna-26-yellow.jpg'
 WHERE sku = 'dolna123' AND COALESCE(image, '') <> 'demo/dreamdolna-26-yellow.jpg';
UPDATE products SET
  gallery_json = CASE WHEN COALESCE(image, '') = '' THEN gallery_json
    WHEN COALESCE(gallery_json, '') IN ('', '[]') THEN json_array(image)
    ELSE '[' || json_quote(image) || ',' || substr(trim(gallery_json), 2) END,
  image = 'demo/dreamdolna-26-pink.jpg'
 WHERE sku = 'dolna125' AND COALESCE(image, '') <> 'demo/dreamdolna-26-pink.jpg';
UPDATE products SET
  gallery_json = CASE WHEN COALESCE(image, '') = '' THEN gallery_json
    WHEN COALESCE(gallery_json, '') IN ('', '[]') THEN json_array(image)
    ELSE '[' || json_quote(image) || ',' || substr(trim(gallery_json), 2) END,
  image = 'demo/dreamdolna-26-red.jpg'
 WHERE sku = 'dolna128' AND COALESCE(image, '') <> 'demo/dreamdolna-26-red.jpg';
UPDATE products SET
  details_html = REPLACE(details_html, 'আরামদায়ক ২টি বসার গদি', '২টি আরামদায়ক গদি: ১টি বসার, ১টি পিছনে হেলান দেওয়ার'),
  features = REPLACE(features, 'সাথে গদি: ২টি' || char(10), 'সাথে গদি: ২টি (বসার আর হেলানের)' || char(10))
 WHERE sku IN ('dolna122', 'dolna123', 'dolna125', 'dolna128');
