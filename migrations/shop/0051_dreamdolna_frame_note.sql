-- শুধু ড্রিম দোলনা: ফ্রেমের আসল ছবিতে ১ আর ২ লেখা থাকে, তাই নিচের লাইন ছোট
UPDATE products SET features = REPLACE(features, 'একটা উপরের রাউন্ডে, একটা নিচের রাউন্ডে। তার উপর কটন সুতায় হাতে বোনা।', 'দুই রাউন্ডের উপর কটন সুতায় হাতে বোনা।') WHERE sku IN ('dolna122', 'dolna123', 'dolna125', 'dolna127', 'dolna128', 'dolna129', 'dolna131', 'dolna132', 'dolna133');
