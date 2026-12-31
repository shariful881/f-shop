/**
 * অর্ডারের উৎস — ক্রেতা কোথা থেকে দোকানে এসেছে (Google বিজ্ঞাপন, Facebook, TikTok, সার্চ, সরাসরি …)।
 *
 * - বিজ্ঞাপনের ক্লিকে লিংকে চিহ্ন থাকে: gclid/gbraid/wbraid (Google Ads), fbclid (Facebook Ads), ttclid (TikTok Ads), অথবা দোকানদারের নিজের utm_source।
 *   fbclid Facebook পেজের সাধারণ পোস্টের লিংকেও বসে, তাই "Facebook Ads"-এ পোস্ট থেকে আসা কিছু অর্ডারও থাকতে পারে (মোঃ-এর সিদ্ধান্ত: বিজ্ঞাপন এডিট করে utm বসানো সম্ভব নয়)। এগুলো পেলে কুকিতে ৭ দিন মনে রাখা হয় (নতুন বিজ্ঞাপনের ক্লিক এলে বদলায়)।
 * - চিহ্ন না থাকলে অন্য সাইটের referer দেখা হয় (Google সার্চ, ফেসবুক …) — শুধু কুকি খালি থাকলে বসে।
 * - অর্ডারের সময়: অর্ডারের পাতার লিংকে চিহ্ন থাকলে সেটা, নইলে কুকি, নইলে "direct"।
 */

export type OrderSrc = { src: string; camp: string | null };

export const SRC_COOKIE = "sx_src";
export const SRC_DAYS = 7;

/** তালিকা আর রিপোর্টে দেখানোর নাম; বাকি utm_source যেমন আছে তেমন দেখায় */
export const SRC_LABEL: Record<string, string> = {
  google: "Google Ads",
  facebook: "Facebook Ads",
  tiktok: "TikTok Ads",
  search: "Google Search",
  youtube: "YouTube",
  direct: "Direct Visit",
  other: "অন্য সাইট",
};

/** ফিল্টারে যেগুলো দেখায় (ক্রমে) */
export const SRC_FILTERS = ["google", "facebook", "tiktok", "search", "direct", "other"] as const;

const GOOGLE = new Set(["google", "youtube", "adwords", "googleads", "google_ads", "gads", "yt"]);
const FACEBOOK = new Set(["facebook", "fb", "ig", "instagram", "meta", "messenger", "fbads", "facebook_ads"]);
const TIKTOK = new Set(["tiktok", "tt", "tiktok_ads"]);

const clean = (v: string | null | undefined, n: number) => {
  const s = (v || "").toLowerCase().trim().replace(/[^a-z0-9._-]/g, "").slice(0, n);
  return s || null;
};

function fromUtm(utm: string): string {
  if (GOOGLE.has(utm)) return "google";
  if (FACEBOOK.has(utm)) return "facebook";
  if (TIKTOK.has(utm)) return "tiktok";
  return utm;
}

/** লিংকের চিহ্ন থেকে বিজ্ঞাপনের উৎস (না থাকলে null) */
export function srcFromUrl(url: string | null | undefined): OrderSrc | null {
  if (!url) return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  const q = u.searchParams;
  const camp = clean(q.get("utm_campaign"), 60);
  const utm = clean(q.get("utm_source"), 30);
  if (utm) return { src: fromUtm(utm), camp };
  if (q.get("gclid") || q.get("gbraid") || q.get("wbraid")) return { src: "google", camp };
  if (q.get("fbclid")) return { src: "facebook", camp };
  if (q.get("ttclid")) return { src: "tiktok", camp };
  return null;
}

/** অন্য সাইটের referer থেকে (চিহ্ন ছাড়া আসা) উৎস; নিজের দোকানের পাতা হলে null */
export function srcFromReferer(ref: string | null | undefined, ownHost: string): OrderSrc | null {
  if (!ref) return null;
  let h: string;
  try { h = new URL(ref).hostname.toLowerCase(); } catch { return null; }
  if (!h || h === ownHost.toLowerCase()) return null;
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|messenger\.com)$/.test(h)) return { src: "facebook", camp: null };
  if (/(^|\.)tiktok\.com$/.test(h)) return { src: "tiktok", camp: null };
  if (/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(h)) return { src: "youtube", camp: null };
  if (/(^|\.)google\.[a-z.]+$|(^|\.)bing\.com$|(^|\.)duckduckgo\.com$|(^|\.)yahoo\.com$/.test(h)) return { src: "search", camp: null };
  return { src: "other", camp: null };
}

export const encodeSrc = (s: OrderSrc) => `${s.src}|${s.camp ?? ""}`;
export function decodeSrc(v: string | null | undefined): OrderSrc | null {
  if (!v) return null;
  const [src, camp] = v.split("|");
  const s = clean(src, 30);
  return s ? { src: s, camp: clean(camp, 60) } : null;
}

/** অর্ডারের সময় উৎস ঠিক করা: অর্ডারের পাতার লিংক → কুকি → সরাসরি */
export function orderSrc(pageUrl: string | null | undefined, cookie: OrderSrc | null): OrderSrc {
  return srcFromUrl(pageUrl) ?? cookie ?? { src: "direct", camp: null };
}

export const srcLabel = (s: string | null | undefined) => (s ? SRC_LABEL[s] ?? s : "");

/** Google বিজ্ঞাপনের ক্লিকের চিহ্ন: "gclid:<মান>" (gbraid/wbraid-ও) — ৯০ দিনের কুকি sx_gc */
export const CLICK_COOKIE = "sx_gc";
export const CLICK_DAYS = 90;
export function clickIdFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  let q: URLSearchParams;
  try { q = new URL(url).searchParams; } catch { return null; }
  for (const k of ["gclid", "gbraid", "wbraid"]) {
    const v = (q.get(k) || "").trim();
    if (/^[A-Za-z0-9_-]{6,200}$/.test(v)) return `${k}:${v}`;
  }
  return null;
}
export const validClickId = (v: string | null | undefined) => (v && /^(gclid|gbraid|wbraid):[A-Za-z0-9_-]{6,200}$/.test(v) ? v : null);
