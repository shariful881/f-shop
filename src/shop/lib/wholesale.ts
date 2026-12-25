/**
 * পাইকারি (B2B) দোকান — শুধু যে কাস্টম থিমের meta-তে `wholesale: true`।
 * - দাম আর অর্ডার শুধু নিবন্ধিত দোকানদারের জন্য (রেজিস্ট্রেশন করলেই, অনুমোদন লাগে না)
 * - এক পণ্যের অনেক সাইজ-রং একসাথে; সর্বনিম্ন পিস আর দামের ধাপ পুরো পণ্যের মোট পিসে
 * - কার্ট দোকানের ডাটাবেসে (কুকিতে শত লাইন ধরে না, আর অন্য ফোনে লগইন করলেও থাকে)
 */
import type { Ctx } from "../env";
import { customMetaOf } from "../custom-themes/meta";
import { sha256Hex } from "./auth";
import { parseOptions, syncVariants, type Product, type ProductOption, type Variant } from "./products";
import { clearSession, readSession, type CookiePair } from "./session-cookie";
import { isHttps } from "./http";
import { setCookie } from "hono/cookie";

export const isWholesale = (s: Record<string, string>) => customMetaOf(s)?.wholesale === true;

/* ---------- দোকানদারের লগইন ---------- */
export type Buyer = {
  id: number; shop_name: string; owner_name: string; phone: string; shop_type: string | null; district: string | null;
  address: string; area: "inside" | "outside"; status: "active" | "blocked"; created_at: string; last_login_at: string | null;
};
export const SHOP_TYPES = ["কাপড়ের দোকান", "কসমেটিকসের দোকান", "কাপড় ও কসমেটিকস", "অনলাইন দোকান", "অন্যান্য"] as const;

export const BUYER_COOKIES: CookiePair = { host: "__Host-buyer_session", legacy: "buyer_session" };
const SESSION_DAYS = 30;
const BUYER_COLS = "b.id, b.shop_name, b.owner_name, b.phone, b.shop_type, b.district, b.address, b.area, b.status, b.created_at, b.last_login_at";

export async function buyerLogin(c: Ctx, buyerId: number) {
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM buyer_sessions WHERE expires_at < datetime('now')"),
    c.env.DB.prepare(`INSERT INTO buyer_sessions (id, buyer_id, expires_at) VALUES (?, ?, datetime('now', '+${SESSION_DAYS} days'))`).bind(await sha256Hex(token), buyerId),
    c.env.DB.prepare("UPDATE buyers SET last_login_at = datetime('now') WHERE id = ?").bind(buyerId),
  ]);
  const secure = isHttps(c);
  setCookie(c, secure ? BUYER_COOKIES.host : BUYER_COOKIES.legacy, token, { path: "/", httpOnly: true, sameSite: "Lax", secure, maxAge: 86400 * SESSION_DAYS });
}

export async function currentBuyer(c: Ctx): Promise<Buyer | null> {
  const { token } = readSession(c, BUYER_COOKIES);
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  return c.env.DB.prepare(
    `SELECT ${BUYER_COLS} FROM buyer_sessions x JOIN buyers b ON b.id = x.buyer_id
     WHERE x.id = ? AND x.expires_at > datetime('now') AND b.status = 'active'`,
  ).bind(await sha256Hex(token)).first<Buyer>();
}

export async function buyerLogout(c: Ctx) {
  const { token } = readSession(c, BUYER_COOKIES);
  if (token) await c.env.DB.prepare("DELETE FROM buyer_sessions WHERE id = ?").bind(await sha256Hex(token)).run();
  clearSession(c, BUYER_COOKIES);
}

/* ---------- সর্বনিম্ন পিস আর দামের ধাপ ---------- */
export type Tier = { min: number; price: number };
export type ColorMode = "random" | "single" | "pick" | "none";
export const COLOR_MODES: ColorMode[] = ["random", "single", "pick", "none"];
export type Rule = { moq: number; tiers: Tier[]; color: ColorMode; colors: string[] };
export const MAX_TIERS = 4;
/** এক সাইজ-রঙে সর্বোচ্চ (অ্যাডমিনের অর্ডার এডিটও ৯৯৯ পর্যন্ত মানে) */
export const MAX_LINE_QTY = 999;
export const MAX_CART_LINES = 300;

export function parseTiers(json: string | null | undefined): Tier[] {
  try {
    const v = JSON.parse(json || "[]");
    if (!Array.isArray(v)) return [];
    return v.map((t) => ({ min: Number(t?.min), price: Number(t?.price) }))
      .filter((t) => Number.isInteger(t.min) && t.min > 1 && Number.isInteger(t.price) && t.price > 0)
      .sort((a, b) => a.min - b.min).slice(0, MAX_TIERS);
  } catch {
    return [];
  }
}
type RuleRow = { moq: number | null; tiers_json: string | null; color_mode: string | null; colors: string | null };
const toRule = (r?: RuleRow | null): Rule => ({
  moq: Math.max(1, r?.moq ?? 1), tiers: parseTiers(r?.tiers_json),
  color: COLOR_MODES.find((m) => m === r?.color_mode) ?? "random", colors: parseColors(r?.colors),
});
/** কমা দিয়ে লেখা রঙের নাম */
export const parseColors = (v: string | null | undefined) => [...new Set((v ?? "").split(/[,،;\n]/).map((x) => x.trim().slice(0, 30)).filter(Boolean))].slice(0, 20);

export async function ruleOf(db: D1Database, productId: number): Promise<Rule> {
  return toRule(await db.prepare("SELECT moq, tiers_json, color_mode, colors FROM wholesale_rules WHERE product_id = ?").bind(productId).first<RuleRow>());
}
export async function allRules(db: D1Database): Promise<Map<number, Rule>> {
  const { results } = await db.prepare("SELECT product_id, moq, tiers_json, color_mode, colors FROM wholesale_rules").all<RuleRow & { product_id: number }>();
  return new Map(results.map((r) => [r.product_id, toRule(r)]));
}
export const NO_RULE: Rule = { moq: 1, tiers: [], color: "random", colors: [] };

/* ---------- রঙের ধরন ---------- */
const COLOR_NAME = /রং|রঙ|কালার|colou?r|শেড|shade/i;
/** পণ্যের অপশনে রং থাকলে তার জায়গা (0/1), না থাকলে -1 */
export const colorOption = (options: ProductOption[]) => options.findIndex((o) => COLOR_NAME.test(o.name));
/** দোকানদারকে দেখানোর রঙের তথ্য; রং বেছে নেওয়ার পণ্যে (অপশনে রং আছে) বা রং না লাগলে null */
export function colorInfo(p: Pick<Product, "options_json">, rule: Rule): { random: boolean; names: string[]; short: string } | null {
  if (rule.color === "none" || rule.color === "pick" || colorOption(parseOptions(p.options_json)) >= 0) return null;
  if (rule.color === "single") return rule.colors.length ? { random: false, names: rule.colors, short: rule.colors.join(", ") } : null;
  return { random: true, names: rule.colors, short: "র‍্যান্ডম রং" };
}
/**
 * পণ্যের অপশন থেকে রং সরিয়ে শুধু সাইজ রাখে (র‍্যান্ডম বা এক রং করলে)। একই সাইজের সব রঙের স্টক যোগ হয়;
 * নিজের দাম থাকে যদি সব রঙে একই হয়; সব রং বন্ধ থাকলে তবেই সাইজটা বন্ধ থাকে।
 */
export async function dropColorOption(db: D1Database, productId: number, options: ProductOption[]) {
  const ci = colorOption(options);
  if (ci < 0) return;
  const rest = options.filter((_, i) => i !== ci);
  const { results } = await db.prepare("SELECT label, price, stock, active FROM product_variants WHERE product_id = ?").bind(productId).all<{ label: string; price: number | null; stock: number | null; active: number }>();
  const merged = new Map<string, { prices: Set<number | null>; stock: number; active: number }>();
  for (const v of results) {
    const size = v.label.split(" / ").filter((_, i) => i !== ci).join(" / ");
    const m = merged.get(size) ?? { prices: new Set(), stock: 0, active: 0 };
    m.prices.add(v.price); m.stock += v.stock ?? 0; m.active = Math.max(m.active, v.active);
    merged.set(size, m);
  }
  await db.prepare("UPDATE products SET options_json = ? WHERE id = ?").bind(rest.length ? JSON.stringify(rest) : null, productId).run();
  await syncVariants(db, productId, rest);
  await db.batch([
    ...[...merged].filter(([size]) => size).map(([size, m]) =>
      db.prepare("UPDATE product_variants SET price = ?, stock = ?, active = ? WHERE product_id = ? AND label = ?").bind(m.prices.size === 1 ? [...m.prices][0]! : null, m.stock, m.active, productId, size)),
    // মোট স্টক: সাইজ না থাকলে পণ্যের স্টকেই সব
    db.prepare("UPDATE products SET stock = ? WHERE id = ? AND track_stock = 1").bind([...merged.values()].reduce((n, m) => n + m.stock, 0), productId),
  ]);
}

/** মোট পিস অনুযায়ী পণ্যের প্রতি পিস দাম */
export const tierPrice = (base: number, tiers: Tier[], qty: number) => tiers.reduce((p, t) => (qty >= t.min ? t.price : p), base);
/** যে সাইজ/রঙের নিজের দাম আছে, মূল দামের সাথে তার পার্থক্যটা প্রতিটা ধাপেই থাকে */
export const unitPrice = (p: Pick<Product, "price">, v: Pick<Variant, "price"> | null, tiers: Tier[], qty: number) =>
  Math.max(0, tierPrice(p.price, tiers, qty) + ((v?.price ?? p.price) - p.price));

/* ---------- কার্ট ---------- */
export type CartLine = { variantId: number | null; label: string | null; qty: number; unit: number; left: number | null };
export type CartGroup = { p: Product; rule: Rule; lines: CartLine[]; qty: number; total: number; problem: string | null };

/** একটা পণ্যের পুরো বাছাই বদলে দেয় (ফর্মে যা আছে সেটাই থাকে; সব ০ হলে পণ্যটা কার্ট থেকে যায়) */
export async function setCartProduct(db: D1Database, buyerId: number, productId: number, picks: { variantId: number; qty: number }[]) {
  await db.batch([
    db.prepare("DELETE FROM buyer_cart WHERE buyer_id = ? AND product_id = ?").bind(buyerId, productId),
    ...picks.filter((x) => x.qty > 0).map((x) =>
      db.prepare("INSERT INTO buyer_cart (buyer_id, product_id, variant_id, qty) VALUES (?, ?, ?, ?)").bind(buyerId, productId, x.variantId, Math.min(MAX_LINE_QTY, x.qty))),
  ]);
}

type Row = Product & { c_variant: number; c_qty: number; v_label: string | null; v_price: number | null; v_stock: number | null; v_active: number | null; n_variants: number; moq: number | null; tiers_json: string | null; color_mode: string | null; colors: string | null };

/** কার্ট পণ্য ধরে সাজানো, দামের ধাপ বসিয়ে। বন্ধ পণ্য আর বন্ধ/মোছা সাইজ-রং বাদ যায়। */
export async function buyerCart(db: D1Database, buyerId: number): Promise<CartGroup[]> {
  const { results } = await db.prepare(
    `SELECT p.*, x.variant_id c_variant, x.qty c_qty, v.label v_label, v.price v_price, v.stock v_stock, v.active v_active, r.moq, r.tiers_json, r.color_mode, r.colors,
            (SELECT COUNT(*) FROM product_variants y WHERE y.product_id = p.id) n_variants
     FROM buyer_cart x JOIN products p ON p.id = x.product_id AND p.is_active = 1
     LEFT JOIN product_variants v ON v.id = x.variant_id AND v.product_id = p.id
     LEFT JOIN wholesale_rules r ON r.product_id = p.id
     WHERE x.buyer_id = ? ORDER BY p.sort_order, p.id, v.sort_order, v.id LIMIT ${MAX_CART_LINES}`,
  ).bind(buyerId).all<Row>();
  const groups = new Map<number, { p: Row; rows: Row[] }>();
  for (const r of results) {
    if (r.n_variants > 0 ? r.v_active !== 1 : r.c_variant !== 0) continue;
    const g = groups.get(r.id) ?? { p: r, rows: [] };
    g.rows.push(r);
    groups.set(r.id, g);
  }
  return [...groups.values()].map(({ p, rows }) => {
    const rule = toRule(p);
    const qty = rows.reduce((n, r) => n + r.c_qty, 0);
    const track = p.track_stock === 1;
    const lines = rows.map((r): CartLine => ({
      variantId: r.c_variant || null, label: r.v_label, qty: r.c_qty,
      unit: unitPrice(p, r.c_variant ? { price: r.v_price } : null, rule.tiers, qty),
      left: track ? (r.c_variant ? r.v_stock ?? 0 : p.stock ?? 0) : null,
    }));
    return { p, rule, lines, qty, total: lines.reduce((t, l) => t + l.unit * l.qty, 0), problem: cartProblem(p, rule, lines, qty) };
  });
}

const digits = (n: number) => String(n).replace(/[0-9]/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]!);
function cartProblem(p: Product, rule: Rule, lines: CartLine[], qty: number): string | null {
  if (p.stock_status === "out") return "এই পণ্য এখন স্টকে নেই";
  const short = lines.find((l) => l.left != null && l.qty > l.left);
  if (short) return `${short.label ? `"${short.label}"` : "এই পণ্য"} স্টকে আছে ${digits(Math.max(0, short.left!))} পিস, পরিমাণ কমিয়ে দিন`;
  if (qty < rule.moq) return `সর্বনিম্ন ${digits(rule.moq)} পিস নিতে হবে, আর ${digits(rule.moq - qty)} পিস বাকি`;
  return null;
}

/** অর্ডারে সেভ করার লাইন (createOrder-এর Product ধরনে) */
export const orderLines = (groups: CartGroup[]): Product[] =>
  groups.flatMap((g) => g.lines.map((l) => ({
    ...g.p, price: l.unit, variant_id: l.variantId, qty: l.qty,
    // অর্ডার, চালান আর স্টিকারেও রঙের কথাটা থাকে, যাতে পরে ভুল বোঝাবুঝি না হয়
    variant_label: [l.label, colorInfo(g.p, g.rule)?.short].filter(Boolean).join(" / ") || null,
  })));
/** অর্ডারের বাড়তি তথ্যে: র‍্যান্ডম পণ্যে কোন কোন রং থেকে যাবে */
export const colorNote = (groups: CartGroup[]) =>
  groups.map((g) => ({ g, c: colorInfo(g.p, g.rule) })).filter((x) => x.c?.random && x.c.names.length).map((x) => `${x.g.p.name}: ${x.c!.names.join(", ")}`).join("; ").slice(0, 600);

export const cartTotals = (groups: CartGroup[]) => ({ qty: groups.reduce((n, g) => n + g.qty, 0), subtotal: groups.reduce((n, g) => n + g.total, 0) });

/* ---------- অর্ডার শিট: রং ধরে ভাগ, ভেতরে সাইজ ---------- */
export type SheetCell = { variant: Variant; size: string };
export type SheetBlock = { color: string | null; cells: SheetCell[] };
/** দুই অপশন হলে রং ধরে ভাগ (রঙের নাম না চিনলে দ্বিতীয় অপশন ধরে); এক অপশন হলে এক ভাগ */
export function sheetBlocks(options: { name: string; values: string[] }[], variants: Variant[]): SheetBlock[] {
  const parts = variants.map((v) => ({ v, x: v.label.split(" / ") }));
  if (options.length < 2 || parts.some((p) => p.x.length !== 2)) return [{ color: null, cells: variants.map((v) => ({ variant: v, size: v.label })) }];
  const ci = COLOR_NAME.test(options[0]!.name) ? 0 : 1;
  const blocks = new Map<string, SheetCell[]>();
  for (const { v, x } of parts) blocks.set(x[ci]!, [...(blocks.get(x[ci]!) ?? []), { variant: v, size: x[1 - ci]! }]);
  return [...blocks].map(([color, cells]) => ({ color, cells }));
}
