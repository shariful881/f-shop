import type { CustomThemeMeta } from "../types";

/**
 * গুড্ডি — রজনী ফ্যাশনের এক পণ্যের সাইট (ইন্ডিয়ান গুড্ডি ব্রা, ৪ পিস কম্বো)।
 * হোম পেজ = যে চালু পণ্যের slug-এ "guddi" আছে তার ল্যান্ডিং আর অর্ডার ফর্ম। এমন পণ্য না থাকলে দোকানের সাধারণ হোম।
 * অন্য পণ্যের /p/slug আগের মতোই মূল ল্যান্ডিং দেখায় (চলতি বিজ্ঞাপনের লিংক ভাঙে না)।
 */
const meta: CustomThemeMeta = {
  key: "guddi",
  name: "গুড্ডি (এক পণ্যের সাইট)",
  base: "pro",
  css: true,
  single: true,
  featured: "guddi",
  cfg: {
    c_brand: "#c2185b", c_accent: "#c2185b", c_btn: "#c2185b", c_btn_text: "#ffffff",
    bottom_nav: "0", float_whatsapp: "0", pd_variant_style: "pills", rv_landing: "1",
  },
};
export default meta;
