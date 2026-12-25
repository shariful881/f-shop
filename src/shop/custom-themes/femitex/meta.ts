import type { CustomThemeMeta } from "../types";

/**
 * ফেমিটেক্স (femitexbd.com) — পাইকারি পোর্টাল: ব্রা, পেন্টি, মেকআপ, মাস্ক, হাত মোজা, পা মোজা।
 * ক্রেতা শুধু দোকানদার। রেজিস্ট্রেশন করলেই দাম দেখা যায়; পিস ধরে অর্ডার, সর্বনিম্ন আর দামের ধাপ; ক্যাশ অন ডেলিভারি।
 */
const meta: CustomThemeMeta = {
  key: "femitex",
  name: "ফেমিটেক্স (পাইকারি পোর্টাল)",
  base: "pro",
  css: true,
  wholesale: true,
  cfg: { c_brand: "#6a1b4d", c_accent: "#6a1b4d", c_btn: "#6a1b4d", c_btn_text: "#ffffff", font_heading: "anek", bottom_nav: "0", float_whatsapp: "0", float_call: "0", side_cart: "0", back_top: "0" },
};
export default meta;
