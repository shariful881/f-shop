import type { CustomThemeMeta } from "../types";

/**
 * জয় সেমিজ — এক পণ্যের সাইট (তার আর হুক ছাড়া সিমলেস সেমিজ ব্রা, সাইজ M/L/XL)।
 * হোম পেজেই পণ্যের ল্যান্ডিং + অর্ডার ফর্ম; ফেসবুক বিজ্ঞাপনের লিংক সরাসরি হোম পেজে।
 */
const meta: CustomThemeMeta = {
  key: "semiz",
  name: "জয় সেমিজ (এক পণ্যের সাইট)",
  base: "pro",
  css: true,
  single: true,
  cfg: {
    c_brand: "#9d174d", c_accent: "#db2777", c_btn: "#be185d", c_btn_text: "#ffffff",
    bottom_nav: "0", float_whatsapp: "1", pd_variant_style: "pills",
  },
};
export default meta;
