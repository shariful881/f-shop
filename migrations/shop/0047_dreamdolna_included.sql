-- শুধু ড্রিম দোলনার ৯টা পণ্য (SKU ধরে): দোলনার সাথে কী কী থাকে, মোঃ-এর দেওয়া তথ্য (৩০ ডিসেম্বর ২০২৬)
UPDATE products SET
  details_html = REPLACE(REPLACE(details_html, 'আরামদায়ক গদি', 'ব্লু কালারের ১টি আরামদায়ক বসার গদি'), 'উন্নতমানের রশি', 'যেকোনো জায়গায় ঝুলানোর জন্য প্রায় ৬ ফিট চায়না রশি'),
  features = features || char(10) || 'সাথে গদি: ব্লু কালারের ১টি' || char(10) || 'ঝুলানোর রশি: প্রায় ৬ ফিট (চায়না)'
 WHERE sku IN ('dolna127', 'dolna129', 'dolna131', 'dolna132', 'dolna133') AND features NOT LIKE '%৬ ফিট%';
UPDATE products SET
  details_html = REPLACE(details_html, 'দোলনা ঝুলানোর জন্য এস হুক আর শিকল', 'ঝুলানোর জন্য ৩ ফিট এসএস (স্টেইনলেস স্টিল) শিকল আর ১টি এস হুক'),
  features = features || char(10) || 'সাথে গদি: ২টি' || char(10) || 'ঝুলানোর শিকল: ৩ ফিট এসএস, সাথে এস হুক'
 WHERE sku IN ('dolna122', 'dolna123', 'dolna125', 'dolna128') AND features NOT LIKE '%৩ ফিট%';
