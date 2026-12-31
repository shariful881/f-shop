import type { Product } from "./products";

export type OrderStatus = "new" | "confirmed" | "shipped" | "cancelled" | "fake";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: "নতুন",
  confirmed: "কনফার্ম",
  shipped: "শিপড",
  cancelled: "বাতিল",
  fake: "ফেক",
};

export type Order = {
  id: number;
  /** অটো কল: queued | calling | confirmed | cancelled | no_answer … */
  call_status?: string | null;
  call_attempts?: number;
  order_no: string;
  name: string;
  phone: string;
  address: string;
  area: "inside" | "outside";
  note: string | null;
  subtotal: number;
  delivery_charge: number;
  total: number;
  status: OrderStatus;
  device_id: string | null;
  ip: string | null;
  user_agent: string | null;
  fbp: string | null;
  fbc: string | null;
  source_url: string | null;
  src?: string | null;
  src_campaign?: string | null;
  click_id?: string | null;
  confirmed_at: string | null;
  purchase_sent_at: string | null;
  purchase_response: string | null;
  purchase_sending_until: string | null;
  coupon_code: string | null;
  discount: number;
  courier: string | null;
  consignment_id: string | null;
  /** কুরিয়ারে একবার খোঁজা ক্রেতার রিপোর্ট (JSON — CourierSummary) */
  courier_report?: string | null;
  tracking_code: string | null;
  courier_status: string | null;
  courier_sent_at: string | null;
  shipped_at?: string | null;
  printed_at?: string | null;
  courier_checked_at: string | null;
  courier_response: string | null;
  outcome?: "delivered" | "returned" | null;
  advance_amount?: number;
  pay_method?: string | null;
  pay_trx?: string | null;
  pay_sender?: string | null;
  pay_status?: "pending" | "verified" | "rejected" | null;
  stock_applied?: number;
  pay_checked_at?: string | null;
  outcome_at?: string | null;
  created_at: string;
  updated_at: string;
  email?: string | null;
  extra_json?: string | null;
  /** স্প্যাম ফিল্টার: 0 সাধারণ, 1 স্প্যাম তালিকায়, 2 যাচাই চলছে */
  spam?: number;
  spam_score?: number | null;
  spam_reasons?: string | null;
  was_spam?: number;
  spam_released?: number;
  fp?: string | null;
  fill_ms?: number | null;
  geo_city?: string | null;
};

/** চেকআউটের নিজের ঘরগুলো (লেবেল → মান) */
export function orderExtras(o: Pick<Order, "extra_json">): [string, string][] {
  try {
    const v = JSON.parse(o.extra_json || "[]");
    return Array.isArray(v) ? v.filter((x) => Array.isArray(x) && x.length === 2).map((x) => [String(x[0]), String(x[1])] as [string, string]) : [];
  } catch {
    return [];
  }
}

/** সব দোকানের ডিফল্ট অর্ডার নম্বরের শুরু (আগে ছিল FS- — পুরনো কাজের নাম F-Shop থেকে) */
export const DEFAULT_ORDER_PREFIX = "ORD-";
/** দোকানের অর্ডার নম্বরের শুরুর অক্ষর (দোকানদার চাইলে নিজেরটা, যেমন KB-) — পুরনো ডিফল্ট FS- হলে ORD- */
export const orderPrefix = (s: Record<string, string | undefined>) => {
  const p = s.order_prefix || "";
  return /^[A-Z0-9-]{1,6}$/.test(p) && p !== "FS-" ? p : DEFAULT_ORDER_PREFIX;
};

export type OrderItem = {
  id: number;
  order_id: number;
  product_id: number | null;
  product_name: string;
  price: number;
  qty: number;
  variant_id?: number | null;
  variant_label?: string | null;
};

export type NewOrder = {
  name: string;
  phone: string;
  address: string;
  area: "inside" | "outside";
  note: string;
  deliveryCharge: number;
  deviceId: string | null;
  ip: string;
  /** IP থেকে আনুমানিক শহর (Cloudflare) */
  city?: string | null;
  userAgent: string;
  fbp: string | null;
  fbc: string | null;
  sourceUrl: string;
  /** অর্ডারের উৎস (Google/Facebook …); প্যানেল থেকে লেখা অর্ডারে নেই */
  src?: import("./order-source").OrderSrc | null;
  /** Google বিজ্ঞাপনের ক্লিকের চিহ্ন */
  clickId?: string | null;
  couponId?: number | null;
  couponCode?: string | null;
  discount?: number;
  email?: string | null;
  extras?: [string, string][];
  prefix?: string;
  /** অগ্রিম পেমেন্ট (ধাপ ৬) */
  advance?: { amount: number; method: string; trx: string; sender: string | null } | null;
  /** স্প্যাম যাচাই: held = সেভের সময় "যাচাই চলছে" (spam = 2) */
  spam?: { held: boolean; fp: string | null; fillMs: number | null } | null;
};

export const AREA_LABEL = { inside: "ঢাকার ভিতরে", outside: "ঢাকার বাইরে" } as const;
/** সারা দেশে এক চার্জের দোকানে (lib/settings.ts oneArea) এলাকার জায়গায় "সারা বাংলাদেশ" */
export const areaLabel = (area: "inside" | "outside", one?: boolean): string => (one ? "সারা বাংলাদেশ" : AREA_LABEL[area]);

/**
 * অর্ডার আর আইটেম একসাথে (একটা batch = একটা transaction) সেভ করে।
 * অর্ডার নম্বর: ORD-1001, ORD-1002 … (ছোট থেকে শুরু, ধাপে ধাপে বাড়ে)।
 * যে দোকানে এই শুরুর অক্ষরে আগের নিয়মের ৬ অঙ্কের নম্বর আছে (যেমন KB-100250), সেখানে সেভাবেই চলতে থাকে।
 */
export async function createOrder(db: D1Database, o: NewOrder, products: Product[]): Promise<{ id: number; order_no: string }> {
  const subtotal = products.reduce((s, p) => s + p.price * (p.qty ?? 1), 0);
  const discount = Math.max(0, Math.min(o.discount ?? 0, subtotal + o.deliveryCharge));
  const total = subtotal + o.deliveryCharge - discount;
  const tmp = "TMP-" + crypto.randomUUID();

  const stmts = [
    db
      .prepare(
        `INSERT INTO orders (order_no, name, phone, address, area, note, subtotal, delivery_charge, total, status,
           device_id, ip, user_agent, fbp, fbc, source_url, coupon_code, discount, email, extra_json, geo_city, src, src_campaign, click_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(tmp, o.name, o.phone, o.address, o.area, o.note || null, subtotal, o.deliveryCharge, total,
        o.deviceId, o.ip, o.userAgent, o.fbp, o.fbc, o.sourceUrl, discount ? o.couponCode ?? null : null, discount,
        o.email || null, o.extras?.length ? JSON.stringify(o.extras) : null, o.city ? String(o.city).slice(0, 60) : null,
        o.src?.src ?? null, o.src?.camp ?? null, o.clickId ?? null),
    ...products.map((p) =>
      db
        .prepare(
          "INSERT INTO order_items (order_id, product_id, product_name, price, qty, variant_id, variant_label) VALUES ((SELECT id FROM orders WHERE order_no = ?), ?, ?, ?, ?, ?, ?)",
        )
        .bind(tmp, p.id, p.name, p.price, p.qty ?? 1, p.variant_id ?? null, p.variant_label ?? null),
    ),
    ...(o.spam ? [db.prepare("UPDATE orders SET spam = ?, fp = ?, fill_ms = ? WHERE order_no = ?").bind(o.spam.held ? 2 : 0, o.spam.fp, o.spam.fillMs, tmp)] : []),
    ...(o.couponId && discount ? [db.prepare("UPDATE coupons SET used_count = used_count + 1 WHERE id = ?").bind(o.couponId)] : []),
    ...(o.advance ? [db.prepare("UPDATE orders SET advance_amount = ?, pay_method = ?, pay_trx = ?, pay_sender = ?, pay_status = 'pending' WHERE order_no = ?")
      .bind(Math.min(o.advance.amount, total), o.advance.method, o.advance.trx, o.advance.sender, tmp)] : []),
    db.prepare(
      `UPDATE orders SET order_no = ? || (id + CASE WHEN EXISTS (SELECT 1 FROM orders o2 WHERE o2.order_no = ? || (100000 + o2.id)) THEN 100000 ELSE 1000 END)
       WHERE order_no = ? RETURNING id, order_no`,
    ).bind(o.prefix || DEFAULT_ORDER_PREFIX, o.prefix || DEFAULT_ORDER_PREFIX, tmp),
  ];
  const results = await db.batch<{ id: number; order_no: string }>(stmts);
  const row = results[results.length - 1]!.results[0]!;
  return { id: row.id, order_no: row.order_no };
}

export async function getOrderByNo(db: D1Database, orderNo: string) {
  const order = await db.prepare("SELECT * FROM orders WHERE order_no = ?").bind(orderNo).first<Order>();
  if (!order) return null;
  const { results: items } = await db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id").bind(order.id).all<OrderItem>();
  return { order, items };
}

export async function getOrderById(db: D1Database, id: number) {
  const order = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first<Order>();
  if (!order) return null;
  const { results: items } = await db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id").bind(order.id).all<OrderItem>();
  return { order, items };
}
