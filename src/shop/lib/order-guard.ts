import type { Settings } from "./settings";
import { normalizePhone } from "./phone";

export type OrderInput = Record<string, string>;

export type ValidationResult =
  | { ok: true; phone: string; area: "inside" | "outside" }
  | { ok: false; errors: Record<string, string> };

/** ফর্মের ইনপুট যাচাই (সার্ভারে — JS বন্ধ করেও এড়ানো যাবে না) */
export function validateOrderInput(v: OrderInput): ValidationResult {
  const errors: Record<string, string> = {};
  if (!v.name || v.name.length < 2) errors.name = "আপনার নাম লিখুন";
  const phone = normalizePhone(v.phone);
  if (!v.phone) errors.phone = "মোবাইল নম্বর লিখুন";
  else if (!phone) errors.phone = "সঠিক মোবাইল নম্বর লিখুন (যেমন 01712345678)";
  if (!v.address || v.address.length < 5) errors.address = "সম্পূর্ণ ঠিকানা লিখুন";
  if (v.area !== "inside" && v.area !== "outside") errors.area = "ডেলিভারি এলাকা বাছাই করুন";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, phone: phone!, area: v.area as "inside" | "outside" };
}

export const MSG_BLOCKED = (contact: string) =>
  `দুঃখিত, এই মুহূর্তে আপনার অর্ডার নেওয়া সম্ভব হচ্ছে না। যোগাযোগ করুন: ${contact}`;

export const MSG_PENDING = (contact: string) =>
  `আপনার আগের অর্ডারটি এখনো কনফার্মের অপেক্ষায় আছে। কনফার্ম হলে আবার অর্ডার দিতে পারবেন। দরকার হলে যোগাযোগ করুন: ${contact}`;

export const MSG_REPEAT = (contact: string) =>
  `আপনি কিছুক্ষণ আগেই অর্ডার করেছেন। আবার অর্ডার করতে চাইলে আমাদের সাথে যোগাযোগ করুন: ${contact}`;

/** আটকানোর কারণ — অসম্পূর্ণ অর্ডারের তালিকায় দোকানদার এটা দেখে */
export type GuardReason = "blocked" | "pending" | "duplicate" | "repeat";
export const GUARD_REASON_LABEL: Record<GuardReason, string> = {
  blocked: "ব্লক করা নম্বর/মোবাইল",
  pending: "আগের অর্ডার কনফার্ম হয়নি",
  duplicate: "একই পণ্য আবার (ডুপ্লিকেট)",
  repeat: "অল্প সময়ে আবার অর্ডার",
};

/** "অর্ডার সুরক্ষা" সেটিংস — ফাঁকা থাকলে ডিফল্ট */
export function guardConfig(s: Settings) {
  const hours = (v: string | undefined, d: number) => Math.min(720, Math.max(1, parseInt(v || "", 10) || d));
  return {
    pending: s.guard_pending !== "0",
    same: s.guard_same !== "0",
    sameHours: hours(s.guard_same_hours, 24),
    other: s.guard_other === "1",
    otherHours: hours(s.guard_other_hours, 72),
    message: (s.guard_msg || "").trim(),
    buttons: s.guard_buttons !== "0",
    blockCancelled: s.block_cancelled === "1",
  };
}

export type GuardResult = { ok: true } | { ok: false; reason: GuardReason; message: string };

/**
 * অর্ডার সুরক্ষা:
 * - নম্বর বা ডিভাইস ব্ল্যাকলিস্টে থাকলে অর্ডার নয় (সবসময়)
 * - একই নম্বর/ডিভাইসের কোনো অর্ডার "নতুন" অবস্থায় থাকলে নতুন অর্ডার নয় (চালু/বন্ধ)
 * - একই পণ্য X ঘণ্টার মধ্যে আবার নয় (চালু/বন্ধ)
 * - যেকোনো পণ্য Y ঘণ্টার মধ্যে আবার নয় (শুরুতে বন্ধ)
 * বাতিল/ফেক অর্ডার সময়ের হিসাবে ধরা হয় না।
 */
export async function checkOrderGuards(
  db: D1Database,
  phone: string,
  deviceIds: string[],
  s: Settings,
  productIds: number[] = [],
): Promise<GuardResult> {
  const contact = s.contact_phone || "";
  const g = guardConfig(s);
  const own = (fallback: string) => g.message || fallback;
  const dph = deviceIds.map(() => "?").join(",");
  const who = `(o.phone = ? ${deviceIds.length ? `OR o.device_id IN (${dph})` : ""})`;

  const blocked = await db
    .prepare(
      `SELECT 1 FROM blacklist_entries
       WHERE (type = 'phone' AND value = ?) ${deviceIds.length ? `OR (type = 'device' AND value IN (${dph}))` : ""}
       LIMIT 1`,
    )
    .bind(phone, ...deviceIds)
    .first();
  if (blocked) return { ok: false, reason: "blocked", message: MSG_BLOCKED(contact) };

  if (g.pending) {
    const pending = await db.prepare(`SELECT 1 FROM orders o WHERE o.status = 'new' AND ${who} LIMIT 1`).bind(phone, ...deviceIds).first();
    if (pending) return { ok: false, reason: "pending", message: own(MSG_PENDING(contact)) };
  }

  const recent = `o.status NOT IN ('cancelled', 'fake') AND ${who} AND o.created_at >= datetime('now', ?)`;
  const ids = [...new Set(productIds.filter((x) => x > 0))];
  if (g.same && ids.length) {
    const dup = await db
      .prepare(
        `SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id
         WHERE ${recent} AND i.product_id IN (${ids.map(() => "?").join(",")}) LIMIT 1`,
      )
      .bind(phone, ...deviceIds, `-${g.sameHours} hours`, ...ids)
      .first();
    if (dup) return { ok: false, reason: "duplicate", message: own(MSG_REPEAT(contact)) };
  }
  if (g.other) {
    const again = await db.prepare(`SELECT 1 FROM orders o WHERE ${recent} LIMIT 1`).bind(phone, ...deviceIds, `-${g.otherHours} hours`).first();
    if (again) return { ok: false, reason: "repeat", message: own(MSG_REPEAT(contact)) };
  }

  return { ok: true };
}

const LOCK_MS = 20_000;

/**
 * নিয়ম ৬: একই নম্বর বা ডিভাইস দিয়ে একসাথে দুইবার সাবমিট আটকানোর lock।
 * D1 সব write এক এক করে চালায়, তাই এই INSERT একসাথে দুজন পেতে পারে না।
 * lock না পেলে null।
 */
export async function acquireOrderLocks(db: D1Database, phone: string, deviceIds: string[]): Promise<string[] | null> {
  const keys = [`phone:${phone}`, ...deviceIds.map((d) => `device:${d}`)];
  const got: string[] = [];
  const now = Date.now();
  for (const key of keys) {
    const r = await db
      .prepare(
        `INSERT INTO order_locks (key, expires_at) VALUES (?, ?)
         ON CONFLICT(key) DO UPDATE SET expires_at = excluded.expires_at WHERE order_locks.expires_at < ?`,
      )
      .bind(key, now + LOCK_MS, now)
      .run();
    if (!r.meta.changes) {
      await releaseOrderLocks(db, got);
      return null;
    }
    got.push(key);
  }
  return got;
}

export async function releaseOrderLocks(db: D1Database, keys: string[]) {
  if (!keys.length) return;
  await db.prepare(`DELETE FROM order_locks WHERE key IN (${keys.map(() => "?").join(",")})`).bind(...keys).run();
}

/**
 * Rate limit: নির্দিষ্ট সময়ে একটা key থেকে সর্বোচ্চ কতবার।
 * সীমা পার হলে false।
 */
export async function hitRateLimit(db: D1Database, key: string, max: number, windowSec: number): Promise<boolean> {
  const now = Date.now();
  const bucket = Math.floor(now / (windowSec * 1000));
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, count, expires_at) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET count = count + 1
       RETURNING count`,
    )
    .bind(`${key}:${bucket}`, (bucket + 1) * windowSec * 1000)
    .first<{ count: number }>();
  if (Math.random() < 0.05) {
    await db.prepare("DELETE FROM rate_limits WHERE expires_at < ?").bind(now).run();
    await db.prepare("DELETE FROM order_locks WHERE expires_at < ?").bind(now).run();
  }
  return (row?.count ?? 1) <= max;
}

/** গোনা না বাড়িয়ে শুধু দেখা — এই সময়-ঘরে কয়বার হয়েছে */
export async function peekRateLimit(db: D1Database, key: string, windowSec: number): Promise<number> {
  const bucket = Math.floor(Date.now() / (windowSec * 1000));
  const row = await db.prepare("SELECT count FROM rate_limits WHERE key = ?").bind(`${key}:${bucket}`).first<{ count: number }>();
  return row?.count ?? 0;
}

export const ORDER_RATE_LIMIT = { max: 5, windowSec: 60 };
