/**
 * পুরনো সাইটের লিংক হুবহু রাখা (meta.urls === "storex")।
 * ভেতরের কোড সব জায়গায় আমাদের সাধারণ লিংক (/product, /p, /c, /page, /blog) লেখে — পাতা পাঠানোর আগে এখানে
 * একবারে পুরনো ধাঁচে বদলে যায়। তাই নতুন ফিচারের লিংকও নিজে থেকে ঠিক হয়।
 */
import type { Category, Product } from "./products";
import type { Settings } from "./settings";
import { customMetaOf } from "../custom-themes/meta";

export const oldUrls = (s: Settings) => customMetaOf(s)?.urls === "storex";

/** ক্যাটাগরির লিংক: নিজের slug, না থাকলে নাম থেকে, তাও না হলে আইডি */
export const categorySlug = (c: Pick<Category, "id" | "name" | "slug">) =>
  c.slug || c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || String(c.id);

/** পণ্যের পেজের মূল অংশ — দোকানের ধরন অনুযায়ী (শেষে / আছে) */
export function productBase(s: Settings): string {
  const m = customMetaOf(s);
  return m?.urls ? "/products/" : m?.wholesale ? "/product/" : m?.catalog ? "/" : "/p/";
}

/** Pixel/CAPI/ফিডে পণ্যের আইডি */
export const trackId = (s: Settings, p: Pick<Product, "id" | "sku">) => (customMetaOf(s)?.skuIds && p.sku) || String(p.id);

/** অর্ডারের লাইনের পণ্যগুলোর আইডি → Pixel-এর আইডি (SKU ব্যবহার না করলে query লাগে না) */
export async function trackIds(db: D1Database, s: Settings, ids: (number | null | undefined)[]): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  const list = [...new Set(ids.filter((x): x is number => !!x))].slice(0, 50);
  if (!customMetaOf(s)?.skuIds || !list.length) return out;
  const { results } = await db.prepare(`SELECT id, sku FROM products WHERE id IN (${list.map(() => "?").join(",")})`).bind(...list).all<{ id: number; sku: string | null }>();
  for (const r of results) if (r.sku) out.set(r.id, r.sku);
  return out;
}

const LINK = /(\s(?:href|action|data-share-url)=")\/(product|p|page|c|blog|track)(?=[/"?#])([^"]*)/g;
const BASE: Record<string, string> = { product: "/products", p: "/products", page: "/pages", blog: "/blogs", track: "/order-tracking" };

/** একটা ভেতরের পথ → পুরনো ধাঁচের পথ (বদলানোর কিছু না থাকলে যেমন আছে) */
export function oldPath(path: string, cats: Map<string, string>): string {
  const m = /^\/(product|p|page|c|blog|track)(?=[/?#]|$)(.*)$/s.exec(path);
  if (!m || (m[1] === "track" && m[2]!.startsWith("/"))) return path; // /track/invoice যেমন আছে
  if (m[1] !== "c") return BASE[m[1]!] + m[2]!;
  const c = /^\/(\d+)(.*)$/s.exec(m[2]!);
  return c && cats.has(c[1]!) ? `/categories/${encodeURIComponent(cats.get(c[1]!)!)}${c[2]}` : path;
}

export const rewriteLinks = (html: string, cats: Map<string, string>) =>
  html.replace(LINK, (_a, pre: string, k: string, rest: string) => pre + oldPath(`/${k}${rest}`, cats));

export async function categorySlugs(db: D1Database): Promise<Map<string, string>> {
  const { results } = await db.prepare("SELECT id, name, slug FROM categories").all<{ id: number; name: string; slug: string | null }>();
  return new Map(results.map((c) => [String(c.id), categorySlug(c)]));
}

/** এই পেজের একটাই আসল ঠিকানা (canonical) — fbclid, utm ইত্যাদি বাদ, শুধু পাতার নম্বর থাকে। যেগুলোর দরকার নেই: null */
export function canonicalPath(url: URL): string | null {
  if (!/^\/($|products(\/|$)|categories(\/|$)|pages\/|blogs(\/|$))/.test(url.pathname)) return null;
  const n = parseInt(url.searchParams.get("page") || "", 10);
  return url.pathname + (n > 1 ? `?page=${n}` : "");
}
