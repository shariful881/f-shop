import type { CustomThemeMeta } from "../types";
import { CRITICAL } from "./critical";
import { FONT_FACES } from "./fonts";

/**
 * Dream Dolna — dreamdolna.com StoreX থেকে SellxBD-তে। পুরনো লিংক হুবহু (urls: "storex"),
 * একই লোগো আর কমলা রং (#FF5733)। বিজ্ঞাপন চলে হোম, ক্যাটাগরি, পণ্যের পেজ আর ক্যাটালগে।
 */
const meta: CustomThemeMeta = {
  key: "dreamdolna",
  name: "ড্রিম দোলনা",
  base: "classic",
  css: true,
  urls: "storex",
  skuIds: true,
  oneArea: true,
  fast: { css: CRITICAL, fonts: FONT_FACES },
  // আগের সাইটে এগুলো ফাঁকা পেজ ছিল (sitemap-এ ছিল, noindex) — ৪০৪ না দেখিয়ে হোমে
  moved: { "/guddi-bra": "/", "/cotton-bra": "/", "/from-bra": "/", "/shukti": "/", "/chapa-shutki": "/", "/order/success": "/" },
  site: { host: "dreamdolna.com", gsc: "aXjiwPYP-LejUvKxLS5sCrE57omUDITEZN631Az1wlA", clarity: "sa6xwpx6im" },
  cfg: {
    c_brand: "#ff5733", c_accent: "#ff5733", c_btn: "#ff5733", c_btn_text: "#ffffff", c_bg: "#ffffff",
    c_topbar_bg: "#000000", c_topbar_text: "#ffffff", c_badge: "#111827", c_price: "#111111",
    font_body: "hind", font_heading: "anek",
    topbar: "1", header_layout: "colored", header_search: "1", header_nav: "1", header_call: "1", header_pages: "0", logo_size: "lg",
    per_row_desktop: "4", per_row_mobile: "1", m1_style: "card", img_ratio: "1/1", card_cart_btn: "0", product_link: "landing",
    list_filter: "0", footer_style: "full", footer_copy: "© Dream Dolna · সারাদেশে ক্যাশ অন ডেলিভারি", footer_payments: "ক্যাশ অন ডেলিভারি", float_whatsapp: "1",
  },
};
export default meta;
