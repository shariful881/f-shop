-- শুধু ড্রিম দোলনা: ২৬ ইঞ্চির ছবির নতুন নকশা (গাঢ় জমিন, মোঃ, ৩১ ডিসেম্বর ২০২৬)। দোকানদার নিজে ছবি বদলালে ছোঁয় না।
UPDATE products SET image = REPLACE(image, 'demo/dreamdolna-26-', 'demo/dreamdolna-26b-') WHERE image LIKE 'demo/dreamdolna-26-%';
