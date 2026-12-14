/**
 * প্যানেলের ফোন: ব্রাউজার থেকেই ক্রেতাকে কল করা আর নিজস্ব নম্বরে আসা কল ধরা।
 *
 * কল আসলে চলে ব্রাউজার ↔ প্রোভাইডারের SIP সার্ভার (WebSocket, JsSIP)। আমাদের সার্ভার শুধু:
 *  - ব্রাউজারকে SIP অ্যাকাউন্ট দেয় (দোকানের নিজস্ব নম্বরের, না থাকলে সাধারণটা — তখন কল আসে না, শুধু যায়)
 *  - প্রতিটা কলের হিসাব রাখে (phone_calls) আর খরচ কাটে — সময় গোনা হয় সার্ভারের ঘড়িতে
 *    (ধরা থেকে শেষ পর্যন্ত; ব্রাউজার ৩০ সেকেন্ড পরপর জানায়, না জানালে শেষ জানানো পর্যন্ত)
 *  - নম্বর ধরে ক্রেতার সব তথ্য (অর্ডার, কল, SMS) দেয় — কল চলার সময় পপআপে দেখানোর জন্য
 * টেস্ট মোডে ব্রাউজার কল সাজিয়ে দেখায় (আসল কল নয়), খরচ নেই।
 */
import { applyLedger } from "../../platform/billing";
import { normalizePhone } from "./phone";
import { callCharge, voicePlatform, voiceReady, type VoicePlatform } from "./autocall";

export type PhoneConfig =
  | { on: false }
  | { on: true; test: boolean; wss: string; domain: string; user: string; pass: string; number: string | null; incoming: boolean; rate: number };

export async function phoneConfig(platformDb: D1Database, shopId: string, ps: Record<string, string>): Promise<PhoneConfig> {
  const v = voicePlatform(ps);
  if (!v.on) return { on: false };
  const num = await platformDb.prepare("SELECT number, sip_user, sip_pass FROM voice_numbers WHERE shop_id = ? AND status = 'active' LIMIT 1")
    .bind(shopId).first<{ number: string; sip_user: string | null; sip_pass: string | null }>().catch(() => null);
  if (v.mode === "test") return { on: true, test: true, wss: "", domain: "", user: "", pass: "", number: num?.number ?? null, incoming: !!num, rate: v.webRate };
  const own = !!(num?.sip_user && num.sip_pass);
  const user = own ? num!.sip_user! : v.sipUser;
  const pass = own ? num!.sip_pass! : v.sipPass;
  if (!voiceReady(v) || !v.sipWss || !v.sipDomain || !user || !pass) return { on: false };
  return { on: true, test: false, wss: v.sipWss, domain: v.sipDomain, user, pass, number: num?.number ?? (v.callerId || null), incoming: own, rate: v.webRate };
}

export type PhoneCall = {
  id: number; direction: "out" | "in"; number: string; order_id: number | null; user_id: number | null; user_name: string | null;
  status: "ringing" | "talking" | "ended"; result: string | null; answered_at: string | null; last_ping: string | null; ended_at: string | null;
  duration_sec: number; charge: number; created_at: string;
};

export const PHONE_RESULT: Record<string, string> = {
  talked: "কথা হয়েছে", no_answer: "ধরেননি", busy: "ব্যস্ত", failed: "কল যায়নি", missed: "মিস কল", rejected: "কেটে দেওয়া",
};

/** নম্বর → 01XXXXXXXXX (SIP থেকে +8801…, 8801… আসে); মোবাইল না হলে শুধু অঙ্ক (ল্যান্ডফোন ইত্যাদি) */
export function localNumber(raw: string): string | null {
  const m = normalizePhone(raw || "");
  if (m) return m;
  const d = (raw || "").replace(/[^\d]/g, "");
  return d.length >= 5 && d.length <= 15 ? d : null;
}

/** কল শুরু (বাইরে বা ভিতরে) — বাইরের কলে ব্যালেন্স দেখে */
export async function startPhoneCall(
  db: D1Database, platformDb: D1Database, shopId: string, v: VoicePlatform,
  c: { direction: "out" | "in"; number: string; orderId?: number | null; user: { id: number; name: string } },
): Promise<{ ok: true; id: number; orderId: number | null } | { ok: false; message: string }> {
  if (c.direction === "out" && v.mode !== "test") {
    const shop = await platformDb.prepare("SELECT balance FROM shops WHERE id = ?").bind(shopId).first<{ balance: number }>();
    if (!shop || shop.balance < v.minBalance) return { ok: false, message: `ব্যালেন্স কম — কল করতে কমপক্ষে ৳${v.minBalance} লাগবে` };
  }
  let orderId = c.orderId ?? null;
  if (!orderId) orderId = (await db.prepare("SELECT id FROM orders WHERE phone = ? ORDER BY id DESC LIMIT 1").bind(c.number).first<{ id: number }>())?.id ?? null;
  const r = await db.prepare(
    "INSERT INTO phone_calls (direction, number, order_id, user_id, user_name) VALUES (?, ?, ?, ?, ?) RETURNING id",
  ).bind(c.direction, c.number, orderId, c.direction === "out" ? c.user.id : null, c.direction === "out" ? c.user.name : null).first<{ id: number }>();
  return { ok: true, id: r!.id, orderId };
}

/** ধরা হলো — এখান থেকে সময় গোনা */
export async function answerPhoneCall(db: D1Database, id: number, user?: { id: number; name: string }) {
  await db.prepare(
    `UPDATE phone_calls SET status = 'talking', answered_at = datetime('now'), last_ping = datetime('now'),
       user_id = COALESCE(user_id, ?), user_name = COALESCE(user_name, ?) WHERE id = ? AND status = 'ringing'`,
  ).bind(user?.id ?? null, user?.name ?? null, id).run();
}

export async function pingPhoneCall(db: D1Database, id: number) {
  await db.prepare("UPDATE phone_calls SET last_ping = datetime('now') WHERE id = ? AND status = 'talking'").bind(id).run();
}

/**
 * কল শেষ: সময় = ধরা থেকে এখন (কিন্তু শেষ জানানোর ৪৫ সেকেন্ডের বেশি পরে নয়), সর্বোচ্চ সীমা পর্যন্ত; খরচ একবারই।
 */
export async function endPhoneCall(db: D1Database, platformDb: D1Database, shopId: string, v: VoicePlatform, id: number, reason: string): Promise<PhoneCall | null> {
  const call = await db.prepare("SELECT * FROM phone_calls WHERE id = ?").bind(id).first<PhoneCall>();
  if (!call || call.status === "ended") return call;
  const talked = call.status === "talking";
  const result = talked ? "talked" : call.direction === "in" ? (reason === "rejected" ? "rejected" : "missed") : (["busy", "no_answer", "failed"].includes(reason) ? reason : "no_answer");
  const upd = await db.prepare(
    `UPDATE phone_calls SET status = 'ended', result = ?, ended_at = datetime('now'),
       duration_sec = CASE WHEN answered_at IS NULL THEN 0 ELSE MIN(?, MAX(0, CAST(
         (julianday(MIN(datetime('now'), datetime(COALESCE(last_ping, answered_at), '+45 seconds'))) - julianday(answered_at)) * 86400 AS INTEGER))) END
     WHERE id = ? AND status != 'ended' RETURNING *`,
  ).bind(result, v.webMaxSeconds, id).first<PhoneCall>();
  if (!upd) return call;
  const charge = callCharge(v, upd.duration_sec, upd.direction === "in" ? v.inRate : v.webRate);
  if (charge > 0) {
    await db.prepare("UPDATE phone_calls SET charge = ? WHERE id = ?").bind(charge, id).run();
    await applyLedger(platformDb, shopId, "call_charge", -charge, `phone:${id}`, `${upd.direction === "in" ? "আসা কল" : "প্যানেল থেকে কল"} ${upd.number} · ${upd.duration_sec} সেকেন্ড`);
    upd.charge = charge;
  }
  await platformDb.prepare("INSERT OR IGNORE INTO voice_calls (shop_id, job_id, order_no, phone, result, duration_sec, charge) VALUES (?, ?, NULL, ?, ?, ?, ?)")
    .bind(shopId, -id, upd.number, `${upd.direction === "in" ? "in" : "out"}:${upd.result}`, upd.duration_sec, charge).run().catch(() => {});
  return upd;
}

/** পুরনো "চলছে" কল (ব্রাউজার বন্ধ হয়ে গেলে) শেষ করা — alarm বা পরের কলের সময় */
export async function closeStalePhoneCalls(db: D1Database, platformDb: D1Database, shopId: string, v: VoicePlatform) {
  const { results } = await db.prepare(
    "SELECT id FROM phone_calls WHERE status != 'ended' AND COALESCE(last_ping, created_at) < datetime('now', '-3 minutes') LIMIT 20",
  ).all<{ id: number }>();
  for (const r of results) await endPhoneCall(db, platformDb, shopId, v, r.id, "failed");
}

/* ---------------- নম্বর ধরে ক্রেতার সব তথ্য ---------------- */
export type LookupOrder = { id: number; order_no: string; name: string; address: string; total: number; status: string; outcome: string | null; created_at: string; items: string | null };
export type LookupCall = { at: string; kind: "out" | "in" | "auto"; result: string | null; duration: number; by: string | null };
export type LookupSms = { at: string; event: string; message: string; status: string };
export type Lookup = { number: string; name: string | null; address: string | null; orders: LookupOrder[]; calls: LookupCall[]; sms: LookupSms[]; stats: { total: number; delivered: number; cancelled: number } };

export async function lookupNumber(db: D1Database, number: string): Promise<Lookup> {
  const [orders, calls, auto, sms] = await Promise.all([
    db.prepare(
      `SELECT o.id, o.order_no, o.name, o.address, o.total, o.status, o.outcome, o.created_at,
         (SELECT GROUP_CONCAT(product_name || ' ×' || qty, ', ') FROM order_items WHERE order_id = o.id) items
       FROM orders o WHERE o.phone = ? ORDER BY o.id DESC LIMIT 30`,
    ).bind(number).all<LookupOrder>(),
    db.prepare("SELECT created_at at, direction kind, result, duration_sec duration, user_name by FROM phone_calls WHERE number = ? AND status = 'ended' ORDER BY id DESC LIMIT 30").bind(number).all<LookupCall>(),
    db.prepare("SELECT updated_at at, 'auto' kind, result, COALESCE(duration_sec, 0) duration, NULL by FROM call_jobs WHERE phone = ? AND status = 'done' AND result NOT IN ('skipped', 'off') ORDER BY id DESC LIMIT 30").bind(number).all<LookupCall>(),
    db.prepare("SELECT created_at at, event, message, status FROM sms_logs WHERE phone = ? ORDER BY id DESC LIMIT 30").bind(number).all<LookupSms>(),
  ]);
  const o = orders.results;
  return {
    number,
    name: o.find((x) => x.name && !/^[\d\s+০-৯-]*$/.test(x.name))?.name ?? null,
    address: o[0]?.address ?? null,
    orders: o,
    calls: [...calls.results, ...auto.results].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 30),
    sms: sms.results,
    stats: { total: o.length, delivered: o.filter((x) => x.outcome === "delivered").length, cancelled: o.filter((x) => x.status === "cancelled" || x.status === "fake" || x.outcome === "returned").length },
  };
}
