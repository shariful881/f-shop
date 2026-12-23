import type { CustomThemeMeta } from "../types";

/**
 * জয় সেমিজ — কয়েকটা কম্বোর সাইট (তার আর হুক ছাড়া সিমলেস সেমিজ ব্রা, সাইজ M/L/XL)।
 * হোম পেজে সব কম্বো/পণ্য; প্রতিটা পণ্যের নিজের পেজে (/p/slug) ল্যান্ডিং + অর্ডার ফর্ম।
 * নতুন পণ্য যোগ করলে নিজে হোমে আর অন্য পণ্যের পেজের "প্যাকেজ বাছুন"-এ আসে।
 * ফেসবুক বিজ্ঞাপনের লিংক: যে কম্বোর বিজ্ঞাপন, তার /p/slug (বা সব দেখাতে হোম)।
 */
const meta: CustomThemeMeta = {
  key: "semiz",
  name: "জয় সেমিজ (কম্বোর সাইট)",
  base: "pro",
  css: true,
  catalog: true,
  cfg: {
    c_brand: "#9d174d", c_accent: "#db2777", c_btn: "#be185d", c_btn_text: "#ffffff",
    bottom_nav: "0", float_whatsapp: "1", pd_variant_style: "pills",
  },
};
export default meta;
