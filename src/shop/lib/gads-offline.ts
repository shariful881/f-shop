/**
 * Google Ads অফলাইন কনভার্সন — সার্ভার থেকে কনফার্ম অর্ডার Google-এ।
 *
 * Google Ads প্রতিদিন নিজে একটা গোপন লিংক (HTTPS scheduled upload) থেকে CSV নিয়ে যায়।
 * CSV-তে শুধু কনফার্ম/শিপড অর্ডার, যেগুলো Google বিজ্ঞাপনের ক্লিক (gclid) থেকে এসেছে।
 * ব্রাউজার বন্ধ হোক, নেট না থাকুক — কোনো অর্ডার হারায় না; ফেক/বাতিল অর্ডার কখনো যায় না।
 * একই অর্ডার বারবার ফাইলে থাকলেও Google একবারই গোনে (কনভার্সন নাম + সময় + ক্লিক আইডি একই)।
 */
import { clickIdFromUrl, validClickId } from "./order-source";

export const GADS_CONV_DEFAULT = "Confirmed Order";
export const GADS_FEED_DAYS = 60;
/** Google Ads-এর কনভার্সনের নাম — ইংরেজি/বাংলা অক্ষর, সংখ্যা, স্পেস আর সাধারণ চিহ্ন */
export const GADS_CONV_NAME_RE = /^[\p{L}\p{M}\p{N} _().&-]{2,100}$/u;
export const GADS_FEED_KEY_RE = /^[a-f0-9]{32}$/;

export const gadsConvName = (s: Record<string, string | undefined>) => {
  const n = (s.gads_conv_name || "").trim();
  return GADS_CONV_NAME_RE.test(n) ? n : GADS_CONV_DEFAULT;
};

export function newGadsFeedKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export type GadsFeedOrder = { order_no: string; total: number; created_at: string; click_id: string | null; source_url: string | null };

/** অর্ডারের Google ক্লিক আইডি — জমা রাখা আইডি, না থাকলে অর্ডারের পাতার লিংক থেকে (পুরনো অর্ডার) */
export function orderGclid(o: Pick<GadsFeedOrder, "click_id" | "source_url">): string | null {
  const id = validClickId(o.click_id) ?? clickIdFromUrl(o.source_url);
  if (id?.startsWith("gclid:")) return id.slice(6);
  // click_id-তে gbraid থাকলেও পাতার লিংকে gclid থাকতে পারে
  const fromUrl = clickIdFromUrl(o.source_url);
  return fromUrl?.startsWith("gclid:") ? fromUrl.slice(6) : null;
}

export async function gadsFeedOrders(db: D1Database, days = GADS_FEED_DAYS): Promise<GadsFeedOrder[]> {
  const { results } = await db
    .prepare(
      `SELECT order_no, total, created_at, click_id, source_url FROM orders
       WHERE status IN ('confirmed','shipped') AND created_at >= datetime('now', ?)
         AND (click_id IS NOT NULL OR source_url LIKE '%gclid=%')
       ORDER BY id DESC LIMIT 5000`,
    )
    .bind(`-${days} days`)
    .all<GadsFeedOrder>();
  return results.filter((o) => orderGclid(o));
}

const csvCell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** অর্ডারের created_at (UTC, "YYYY-MM-DD HH:MM:SS") → ISO 8601, সময় অঞ্চলসহ */
export const isoUtc = (t: string) => `${t.trim().replace(" ", "T")}+00:00`;

/**
 * Google Ads Data Manager-এর CSV: প্রথম লাইনেই শিরোনাম, সময় ISO 8601 (অঞ্চলসহ)।
 * কলামের নাম পুরনো টেমপ্লেটের মতোই, তাই ম্যাপিং নিজে থেকে মেলে।
 */
export function gadsFeedCsv(orders: GadsFeedOrder[], convName: string): string {
  const lines = ["Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency,Order ID"];
  for (const o of orders) {
    const g = orderGclid(o);
    if (!g) continue;
    lines.push([g, convName, isoUtc(o.created_at), String(Math.max(0, Math.round(o.total || 0))), "BDT", o.order_no].map(csvCell).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}

/** দুই লেখা সমান কিনা — সময় দেখে চাবি আন্দাজ করা না যায় */
export function sameKey(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Data Manager-এর HTTPS সংযোগ ইউজারনেম আর পাসওয়ার্ড চায়: ইউজারনেম যেকোনো, পাসওয়ার্ড = দোকানের গোপন চাবি */
export const GADS_FEED_USER = "sellxbd";
export function basicAuthKey(header: string | undefined | null): string | null {
  const m = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec((header || "").trim());
  if (!m) return null;
  try {
    const raw = atob(m[1]);
    const i = raw.indexOf(":");
    return i >= 0 ? raw.slice(i + 1) : null;
  } catch { return null; }
}
