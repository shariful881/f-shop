import { customMetaOf } from "../custom-themes/meta";
export type Settings = Record<string, string>;

export const SETTING_KEYS = [
  "site_name",
  "contact_phone",
  "delivery_inside",
  "delivery_outside",
  "fb_pixel_id",
  "fb_capi_token",
  "fb_test_event_code",
  "fb_graph_version",
  "logo",
  "brand_color",
  "accent_color",
  "theme",
  "store_email", "store_address", "whatsapp", "facebook_page", "favicon", "order_email",
  "seo_title", "seo_description", "seo_image", "seo_noindex",
  "ga4_id", "gtm_id", "tiktok_pixel_id", "gads_id", "gads_label",
  "free_delivery_min", "delivery_time_inside", "delivery_time_outside",
  "min_order", "show_note", "thanks_message", "order_form_title",
] as const;

export const THEMES = {
  pro: { name: "প্রো স্টোর", desc: "সার্চ, ক্যাটাগরি মেনু, ব্যানার, মোবাইলে নিচের মেনু — বড় ই-কমার্স সাইটের মতো" },
  classic: { name: "ক্লাসিক", desc: "রঙিন হেডার, কার্ডে বর্ডার — সব ধরনের দোকানের জন্য" },
  minimal: { name: "মিনিমাল", desc: "সাদা, পরিষ্কার, অনেক ফাঁকা জায়গা — প্রিমিয়াম পণ্যের জন্য" },
  bold: { name: "বোল্ড", desc: "বড় লেখা, গাঢ় রং, ছায়া — ফ্যাশন আর অফারের জন্য" },
} as const;
export type ThemeKey = keyof typeof THEMES;
/** দোকানের থিম — কাস্টম থিম চালু থাকলে তার মূল থিম (দোকানদারের বাছাই করা থিম পাশে থাকে) */
export const themeOf = (s: Settings): ThemeKey => {
  const ct = customMetaOf(s);
  if (ct) return ct.base;
  return s.theme && s.theme in THEMES ? (s.theme as ThemeKey) : "classic";
};

const HEX = /^#[0-9a-f]{6}$/i;
export const safeColor = (v: string | undefined, def: string) => (v && HEX.test(v) ? v.toLowerCase() : def);

/** রং একটু গাঢ় করা (hover/শিরোনামের জন্য) */
export function darken(hex: string, f = 0.8): string {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => Math.round(x * f).toString(16).padStart(2, "0"));
  return `#${c.join("")}`;
}

/** দোকানের রং দিয়ে CSS ভেরিয়েবল */
export function themeCss(s: Settings): string {
  const brand = safeColor(s.brand_color, "#0f766e");
  const accent = safeColor(s.accent_color, "#ea580c");
  return `:root{--brand:${brand};--brand-dark:${darken(brand)};--accent:${accent};--accent-dark:${darken(accent, 0.85)}}`;
}

export async function loadSettings(db: D1Database): Promise<Settings> {
  const { results } = await db.prepare("SELECT key, value FROM settings").all<{ key: string; value: string | null }>();
  const s: Settings = {};
  for (const r of results) s[r.key] = r.value ?? "";
  return s;
}

export async function saveSettings(db: D1Database, values: Partial<Settings>) {
  const stmts = Object.entries(values).map(([k, v]) =>
    db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, v ?? ""),
  );
  if (stmts.length) await db.batch(stmts);
}

/** ডেলিভারি চার্জ — নির্দিষ্ট টাকার বেশি অর্ডারে (সেট করা থাকলে) ফ্রি; সব পণ্য "ফ্রি ডেলিভারি" হলেও ফ্রি */
export function deliveryCharge(s: Settings, area: string, subtotal?: number, freeItems?: boolean): number {
  if (freeItems) return 0;
  const free = freeDeliveryMin(s);
  if (free > 0 && subtotal !== undefined && subtotal >= free) return 0;
  const v = area === "inside" ? s.delivery_inside : s.delivery_outside;
  const n = parseInt(v || "0", 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}
/** সারা দেশে এক চার্জ আর এক সময় (কাস্টম থিমের `oneArea`) — ক্রেতাকে এলাকা বাছতে হয় না */
export const oneArea = (s: Settings): boolean =>
  customMetaOf(s)?.oneArea === true
  && deliveryCharge(s, "inside") === deliveryCharge(s, "outside")
  && (s.delivery_time_inside || "").trim() === (s.delivery_time_outside || "").trim();
/** "২-৩ দিন" → "২-৩ দিনের মধ্যে ডেলিভারি পেয়ে যাবেন" */
export const deliveryPromise = (time: string | undefined): string => {
  const v = (time || "").trim();
  return !v ? "" : /(দিন|দিবস)$/.test(v) ? `${v}ের মধ্যে ডেলিভারি পেয়ে যাবেন` : `ডেলিভারির সময়: ${v}`;
};
const posInt = (v: string | undefined) => { const n = parseInt(v || "0", 10); return Number.isFinite(n) && n > 0 ? n : 0; };
export const freeDeliveryMin = (s: Settings) => posInt(s.free_delivery_min);
export const minOrderAmount = (s: Settings) => posInt(s.min_order);

/* ট্র্যাকিং আইডির বৈধ রূপ (স্ক্রিপ্টে বসানোর আগে) */
export const GA4_RE = /^G-[A-Z0-9]{4,15}$/;
/** Google Ads কনভার্সন: AW-1234567890 আর লেবেল (যেমন AbC-D_efG12) */
export const GADS_RE = /^AW-[0-9]{6,15}$/;
export const GADS_LABEL_RE = /^[A-Za-z0-9_-]{4,40}$/;
export const GTM_RE = /^GTM-[A-Z0-9]{4,12}$/;
export const TIKTOK_RE = /^[A-Z0-9]{10,30}$/;
