/**
 * অটো কল: অর্ডার এলে ক্রেতাকে কল — ১ চাপলে কনফার্ম, ২ চাপলে বাতিল, ০ চাপলে দোকানের নম্বরে কথা।
 *
 * কোথায় কী:
 *  - দোকানের সেটিংস (call_*) — অ্যাডমিন → অটো কল
 *  - প্ল্যাটফর্মের সেটিংস (vc_*) — সুপার অ্যাডমিন → অটো কল (রেট, পালস, প্রোভাইডার, নম্বরের সেটআপ ফি)
 *  - কাজের তালিকা: দোকানের call_jobs; সময় হলে দোকানের Durable Object-এর alarm কল করে (cron লাগে না)
 *  - ফলাফল: প্রোভাইডার → POST https://<slug>.<domain>/voice/callback/<job> (HMAC সই) → অর্ডার আপডেট + চার্জ
 *
 * প্রোভাইডার এখনো ঠিক হয়নি, তাই দুই মোড:
 *  - test: আসল কল যায় না; প্যানেল থেকে "১ চাপলো / ধরেনি" করে পুরো ব্যবস্থা পরীক্ষা
 *  - gateway: সাধারণ HTTP চুক্তি (নিচে) — নিজের Asterisk সার্ভার বা যেকোনো প্রোভাইডারের ছোট অ্যাডাপ্টার এটা মানবে
 *
 * gateway চুক্তি:
 *   কল:     POST {vc_gateway_url}/calls   Authorization: Bearer {vc_gateway_key}
 *           { call_id, to: "8801…", from, say, keys: { "1": "confirm", "2": "cancel", "0"?: "transfer" }, transfer_to?, callback_url, max_seconds }
 *           উত্তর: { id }  (২xx)
 *   ফলাফল: POST callback_url   X-Voice-Signature: hex(HMAC-SHA256(body, vc_gateway_key))
 *           { status: "answered" | "no_answer" | "busy" | "failed", digit?: "1", duration?: সেকেন্ড, transferred?: true }
 */
import type { Settings } from "./settings";
import { parseOrderReport } from "./courier";
import { codAmount } from "./payment";
import { parseUtc } from "./order-notes";
import { sendSms, to880 } from "./sms";
import { applyLedger } from "../../platform/billing";

/* ---------------- দোকানের সেটিংস ---------------- */
export type CallWho = "all" | "cod" | "risky";
export type KeyAction = "confirm" | "cancel" | "note";
export type CallCfg = {
  on: boolean;
  who: CallWho;
  /** ঝুঁকির মাপ: কুরিয়ারে এর চেয়ে কম সফলতা হলে কল (risky মোডে) */
  riskRatio: number;
  delayMin: number;
  start: string; // "09:00" ঢাকা সময়
  end: string;   // "21:00"
  attempts: number;
  gapMin: number;
  key1: KeyAction;
  key2: KeyAction;
  transfer: boolean;
  transferTo: string;
  smsFallback: boolean;
  script: string;
};

export const DEFAULT_SCRIPT = "আসসালামু আলাইকুম। আপনি {shop} থেকে {amount} টাকার একটি অর্ডার করেছেন। অর্ডার নিশ্চিত করতে ১ চাপুন। বাতিল করতে ২ চাপুন।";
export const TRANSFER_LINE = " আমাদের সাথে কথা বলতে ০ চাপুন।";
export const DEFAULT_SMS = "{shop}: আপনার {amount} টাকার অর্ডার {order} নিশ্চিত করতে আমাদের কল দিন বা এই নম্বরে উত্তর দিন। ধন্যবাদ।";

const clampInt = (v: string | undefined, def: number, min: number, max: number) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const hhmm = (v: string | undefined, def: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v ?? "") ? v! : def);

export function callCfg(s: Settings): CallCfg {
  return {
    on: s.call_on === "1",
    who: s.call_who === "cod" || s.call_who === "risky" ? s.call_who : "all",
    riskRatio: clampInt(s.call_risk_ratio, 80, 1, 100),
    delayMin: clampInt(s.call_delay_min, 2, 0, 120),
    start: hhmm(s.call_start, "09:00"),
    end: hhmm(s.call_end, "21:00"),
    attempts: clampInt(s.call_attempts, 2, 1, 3),
    gapMin: clampInt(s.call_gap_min, 15, 5, 120),
    key1: s.call_key1 === "note" ? "note" : "confirm",
    key2: s.call_key2 === "note" ? "note" : "cancel",
    transfer: s.call_transfer === "1" && !!s.call_transfer_to,
    transferTo: s.call_transfer_to || "",
    smsFallback: s.call_sms_fallback === "1",
    script: (s.call_script || "").trim() || DEFAULT_SCRIPT,
  };
}

/* ---------------- প্ল্যাটফর্মের সেটিংস (সুপার অ্যাডমিন) ---------------- */
export type VoiceMode = "test" | "gateway";
export type VoicePlatform = {
  on: boolean;
  mode: VoiceMode;
  url: string;
  key: string;
  callerId: string;
  /** প্রতি মিনিট কত টাকা */
  rate: number;
  /** পালস (সেকেন্ড) — চার্জ এই ভাগে গোনা */
  pulse: number;
  /** এর কম ব্যালেন্সে কল যায় না */
  minBalance: number;
  /** নিজস্ব নম্বরের এককালীন সেটআপ ফি */
  setupFee: number;
  maxSeconds: number;
  /** প্যানেল থেকে সরাসরি কলের দাম (প্রতি মিনিট) — দুই দিকে লাইন লাগে, তাই আলাদা */
  bridgeRate: number;
  /** সরাসরি কলের সর্বোচ্চ সময় (সেকেন্ড) */
  bridgeMaxSeconds: number;
};

export function voicePlatform(ps: Record<string, string>): VoicePlatform {
  const num = (k: string, d: number) => { const n = Number(ps[k]); return Number.isFinite(n) && ps[k] !== "" && ps[k] != null ? n : d; };
  return {
    on: ps.vc_on === "1",
    mode: ps.vc_mode === "gateway" ? "gateway" : "test",
    url: (ps.vc_gateway_url || "").replace(/\/+$/, ""),
    key: ps.vc_gateway_key || "",
    callerId: ps.vc_caller_id || "",
    rate: Math.max(0, num("vc_rate", 1)),
    pulse: Math.min(60, Math.max(1, Math.round(num("vc_pulse", 60)))),
    minBalance: Math.max(0, num("vc_min_balance", 10)),
    setupFee: Math.max(0, Math.round(num("vc_number_fee", 500))),
    maxSeconds: Math.min(300, Math.max(30, Math.round(num("vc_max_seconds", 90)))),
    bridgeRate: Math.max(0, num("vc_bridge_rate", Math.max(0, num("vc_rate", 1)) * 2)),
    bridgeMaxSeconds: Math.min(3600, Math.max(60, Math.round(num("vc_bridge_max_seconds", 900)))),
  };
}
export const voiceReady = (v: VoicePlatform) => v.on && (v.mode === "test" || (!!v.url && !!v.key));

/** কলের খরচ: পালস ধরে উপরে গোল, তারপর পুরো টাকায় উপরে গোল (ধরা কলে কমপক্ষে ১ পালস) */
export function callCharge(v: VoicePlatform, durationSec: number, rate = v.rate): number {
  if (!durationSec || durationSec <= 0 || rate <= 0) return 0;
  const units = Math.ceil(durationSec / v.pulse);
  return Math.ceil((units * v.pulse * rate) / 60);
}

/* ---------------- সময় (ঢাকা = UTC+6) ---------------- */
const DHAKA = 6 * 60 * 60 * 1000;
const minsOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const sqlTime = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace("T", " ");

/** ms-কে কল করার সময়ের ভিতরে আনা: ভিতরে থাকলে একই, না থাকলে পরের শুরু */
export function fitWindow(ms: number, start: string, end: string): number {
  const s = minsOf(start), e = minsOf(end);
  if (s === e) return ms;
  const local = ms + DHAKA;
  const dayStart = Math.floor(local / 86400000) * 86400000;
  const m = Math.floor((local - dayStart) / 60000);
  const inside = s < e ? m >= s && m < e : m >= s || m < e;
  if (inside) return ms;
  // পরের শুরু: আজকের শুরু পেরিয়ে গেলে কাল
  let next = dayStart + s * 60000;
  if (next <= local) next += 86400000;
  return next - DHAKA;
}

/* ---------------- কাজ (job) ---------------- */
export type CallJob = {
  id: number; order_id: number | null; phone: string; attempt: number; kind: "order" | "test" | "bridge"; agent?: string | null; agent_name?: string | null; status: string; due_at: string;
  provider_ref: string | null; result: string | null; digit: string | null; duration_sec: number | null; charge: number; error: string | null; created_at: string; updated_at: string;
};

export const RESULT_LABEL: Record<string, string> = {
  confirmed: "১ চাপলেন — কনফার্ম",
  cancelled: "২ চাপলেন — বাতিল",
  key1: "১ চাপলেন",
  key2: "২ চাপলেন",
  transfer: "০ চাপলেন — দোকানে কথা",
  no_key: "ধরলেন, কিছু চাপেননি",
  no_answer: "ধরেননি",
  busy: "ব্যস্ত",
  failed: "কল যায়নি",
  skipped: "কল লাগেনি (ভালো কাস্টমার)",
  low_balance: "ব্যালেন্স কম — কল যায়নি",
  off: "অটো কল বন্ধ",
  talked: "কথা হয়েছে",
  agent_no_answer: "আপনার ফোন ধরা হয়নি",
};
export const CALL_STATUS_LABEL: Record<string, string> = {
  queued: "কল অপেক্ষায়", calling: "কল চলছে", ...RESULT_LABEL,
};
/** আবার চেষ্টা করার মতো ফলাফল */
const RETRY = new Set(["no_answer", "busy", "failed"]);

/** নতুন অর্ডারে কল সাজানো (চালু থাকলে)। ফেরত: সাজানো হলো কি না */
export async function enqueueOrderCall(db: D1Database, s: Settings, ps: Record<string, string>, orderId: number, phone: string, now = Date.now()): Promise<boolean> {
  const cfg = callCfg(s);
  if (!cfg.on || s.demo_mode === "1" || !voiceReady(voicePlatform(ps))) return false;
  const exists = await db.prepare("SELECT 1 FROM call_jobs WHERE order_id = ? LIMIT 1").bind(orderId).first();
  if (exists) return false;
  const due = fitWindow(now + cfg.delayMin * 60000, cfg.start, cfg.end);
  await db.batch([
    db.prepare("INSERT INTO call_jobs (order_id, phone, attempt, kind, due_at) VALUES (?, ?, 1, 'order', ?)").bind(orderId, phone, sqlTime(due)),
    db.prepare("UPDATE orders SET call_status = 'queued' WHERE id = ?").bind(orderId),
  ]);
  return true;
}

/** টেস্ট কল (দোকানদারের নিজের নম্বরে) — সাথে সাথে */
export async function enqueueTestCall(db: D1Database, phone: string): Promise<number> {
  const r = await db.prepare("INSERT INTO call_jobs (order_id, phone, attempt, kind, due_at) VALUES (NULL, ?, 1, 'test', datetime('now')) RETURNING id").bind(phone).first<{ id: number }>();
  return r!.id;
}

/** পরের কাজের সময় (alarm-এর জন্য): অপেক্ষার কাজ, বা উত্তর না আসা কল (১৫ মিনিটে বাতিল ধরা) */
export async function nextCallDue(db: D1Database): Promise<number | null> {
  const r = await db.prepare(
    `SELECT MIN(t) t FROM (SELECT MIN(due_at) t FROM call_jobs WHERE status = 'queued'
       UNION ALL SELECT MIN(datetime(updated_at, '+15 minutes')) FROM call_jobs WHERE status = 'calling')`,
  ).first<{ t: string | null }>().catch(() => null);
  return r?.t ? parseUtc(r.t) : null;
}

/** স্ক্রিপ্টে দোকানের নাম, টাকা, অর্ডার নম্বর বসানো */
export function fillScript(tpl: string, v: { shop: string; amount: number; order: string; product?: string }) {
  return tpl
    .replace(/\{shop\}/g, v.shop)
    .replace(/\{amount\}/g, String(v.amount))
    .replace(/\{order\}/g, v.order)
    .replace(/\{product\}/g, v.product || "");
}

/* ---------------- প্রোভাইডার ---------------- */
export type PlaceInput = { callId: string; to: string; from: string; say: string; transferTo?: string; callbackUrl: string; maxSeconds: number };
export async function placeCall(v: VoicePlatform, p: PlaceInput, fetcher: typeof fetch = fetch): Promise<{ ok: boolean; ref?: string; error?: string }> {
  if (v.mode === "test") return { ok: true, ref: `test-${p.callId}` };
  try {
    const keys: Record<string, string> = { "1": "confirm", "2": "cancel" };
    if (p.transferTo) keys["0"] = "transfer";
    const res = await fetcher(`${v.url}/calls`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${v.key}` },
      body: JSON.stringify({ call_id: p.callId, to: to880(p.to), from: p.from || undefined, say: p.say, keys, transfer_to: p.transferTo ? to880(p.transferTo) : undefined, callback_url: p.callbackUrl, max_seconds: p.maxSeconds }),
      signal: AbortSignal.timeout(15_000),
    });
    const text = (await res.text()).slice(0, 500);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${text}` };
    let ref = "";
    try { ref = String(JSON.parse(text).id ?? ""); } catch {}
    return { ok: true, ref: ref || p.callId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/**
 * প্যানেল থেকে সরাসরি কল: গেটওয়ে আগে দোকানদারের (agent) মোবাইলে কল দেয়, ধরলে ক্রেতাকে যুক্ত করে।
 * ক্রেতা দেখেন দোকানের নিজস্ব নম্বর (থাকলে)। POST {url}/bridge — ফলাফল একই callback-এ:
 * { status: "answered" | "no_answer" | "busy" | "failed" | "agent_no_answer", duration }
 */
export async function placeBridge(v: VoicePlatform, p: { callId: string; agent: string; to: string; from: string; callbackUrl: string }, fetcher: typeof fetch = fetch): Promise<{ ok: boolean; ref?: string; error?: string }> {
  if (v.mode === "test") return { ok: true, ref: `test-${p.callId}` };
  try {
    const res = await fetcher(`${v.url}/bridge`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${v.key}` },
      body: JSON.stringify({ call_id: p.callId, agent: to880(p.agent), to: to880(p.to), from: p.from || undefined, callback_url: p.callbackUrl, max_seconds: v.bridgeMaxSeconds }),
      signal: AbortSignal.timeout(15_000),
    });
    const text = (await res.text()).slice(0, 500);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${text}` };
    let ref = "";
    try { ref = String(JSON.parse(text).id ?? ""); } catch {}
    return { ok: true, ref: ref || p.callId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** সরাসরি কল শুরু (অর্ডারের পাতা থেকে) — কাজ "calling" হিসেবে তৈরি, সাথে সাথে গেটওয়েতে */
export async function startBridge(env: CallEnv, ps: Record<string, string>, o: { id: number; phone: string }, agent: { phone: string; name: string }): Promise<{ ok: boolean; jobId?: number; message: string }> {
  const v = voicePlatform(ps);
  if (!voiceReady(v)) return { ok: false, message: "প্যানেল থেকে কল এখনো চালু হয়নি" };
  const shop = await env.PLATFORM_DB.prepare("SELECT slug, balance FROM shops WHERE id = ?").bind(env.SHOP_ID).first<{ slug: string; balance: number }>();
  if (!shop || shop.balance < v.minBalance) return { ok: false, message: `ব্যালেন্স কম — কমপক্ষে ৳${v.minBalance} লাগবে` };
  const busy = await env.DB.prepare("SELECT 1 FROM call_jobs WHERE kind = 'bridge' AND agent = ? AND status = 'calling' AND updated_at > datetime('now', '-15 minutes') LIMIT 1").bind(agent.phone).first();
  if (busy) return { ok: false, message: "আপনার আগের কলটা এখনো চলছে" };
  const num = await env.PLATFORM_DB.prepare("SELECT number FROM voice_numbers WHERE shop_id = ? AND status = 'active' LIMIT 1").bind(env.SHOP_ID).first<{ number: string }>().catch(() => null);
  const job = await env.DB.prepare(
    "INSERT INTO call_jobs (order_id, phone, attempt, kind, agent, agent_name, status, due_at) VALUES (?, ?, 1, 'bridge', ?, ?, 'calling', datetime('now')) RETURNING id",
  ).bind(o.id, o.phone, agent.phone, agent.name).first<{ id: number }>();
  const r = await placeBridge(v, { callId: `${env.SHOP_ID}:${job!.id}`, agent: agent.phone, to: o.phone, from: num?.number || v.callerId, callbackUrl: `https://${shop.slug}.${env.PLATFORM_DOMAIN}/voice/callback/${job!.id}` }, env.fetcher);
  if (!r.ok) {
    await env.DB.prepare("UPDATE call_jobs SET status = 'done', result = 'failed', error = ?, updated_at = datetime('now') WHERE id = ?").bind(r.error ?? null, job!.id).run();
    return { ok: false, jobId: job!.id, message: `কল যায়নি: ${(r.error ?? "").slice(0, 120)}` };
  }
  await env.DB.prepare("UPDATE call_jobs SET provider_ref = ? WHERE id = ?").bind(r.ref ?? null, job!.id).run();
  return { ok: true, jobId: job!.id, message: v.mode === "test" ? "টেস্ট মোড: আসল কল যায়নি — নিচে ফলাফল বেছে দেখুন" : `আপনার মোবাইলে (${agent.phone}) কল আসছে — ধরলেই ক্রেতার সাথে যুক্ত হবেন` };
}

export async function hmacHex(key: string, body: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** সময়-নিরপেক্ষ তুলনা */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

/* ---------------- ঝুঁকি বাছাই ---------------- */
type OrderLite = { id: number; status: string; order_no: string; phone: string; total: number; advance_amount: number | null; pay_status: string | null; courier_report: string | null };

/** risky/cod মোডে কি কল লাগবে না? ফেরত: কারণ (লাগবে না) বা null (কল হবে) */
export async function skipReason(db: D1Database, cfg: CallCfg, o: OrderLite): Promise<string | null> {
  if (cfg.who === "cod" && codAmount(o) <= 0) return "skipped";
  if (cfg.who !== "risky") return null;
  if (codAmount(o) <= 0) return "skipped";
  const rep = parseOrderReport(o.courier_report);
  if (rep && rep.total >= 3 && rep.ratio != null && rep.ratio >= cfg.riskRatio && !(rep.reports ?? 0)) return "skipped";
  // এই দোকানে আগে ডেলিভারি নিয়েছে, কখনো বাতিল/ফেক নয়
  const h = await db.prepare(
    `SELECT SUM(outcome = 'delivered') good, SUM(status IN ('cancelled', 'fake') OR outcome = 'returned') bad FROM orders WHERE phone = ? AND id != ?`,
  ).bind(o.phone, o.id).first<{ good: number | null; bad: number | null }>().catch(() => null);
  if ((h?.good ?? 0) > 0 && !(h?.bad ?? 0)) return "skipped";
  return null;
}

/* ---------------- alarm: সময় হওয়া কল ---------------- */
export type CallEnv = { DB: D1Database; PLATFORM_DB: D1Database; SHOP_ID: string; PLATFORM_DOMAIN: string; fetcher?: typeof fetch };

/**
 * সময় হওয়া কল পাঠানো আর উত্তর না আসা কল শেষ করা (দোকানের DO-র alarm থেকে)।
 * অর্ডারে কনফার্ম/বাতিল এখানে হয় না — সেটা ফলাফল আসলে (/voice/callback), দোকানের পুরো নিয়ম মেনে।
 */
export async function runDueCalls(env: CallEnv, s: Settings, ps: Record<string, string>, now = Date.now()): Promise<{ placed: number; finished: number }> {
  const db = env.DB;
  const v = voicePlatform(ps);
  const cfg = callCfg(s);
  let placed = 0, finished = 0;

  // ১৫ মিনিটেও ফলাফল আসেনি → "কল যায়নি" ধরে পরের চেষ্টা
  const stale = await db.prepare("SELECT * FROM call_jobs WHERE status = 'calling' AND updated_at <= datetime(?, '-15 minutes') LIMIT 20").bind(sqlTime(now)).all<CallJob>();
  for (const j of stale.results) { await finishJob(env, s, ps, j, { result: "failed", error: "ফলাফল আসেনি" }, now); finished++; }

  const due = await db.prepare("SELECT * FROM call_jobs WHERE status = 'queued' AND due_at <= ? ORDER BY due_at LIMIT 10").bind(sqlTime(now + 30_000)).all<CallJob>();
  if (!due.results.length) return { placed, finished };
  const shop = await env.PLATFORM_DB.prepare("SELECT slug, name, balance FROM shops WHERE id = ?").bind(env.SHOP_ID).first<{ slug: string; name: string; balance: number }>();
  const num = await env.PLATFORM_DB.prepare("SELECT number FROM voice_numbers WHERE shop_id = ? AND status = 'active' LIMIT 1").bind(env.SHOP_ID).first<{ number: string }>().catch(() => null);

  for (const j of due.results) {
    let o: OrderLite | null = null;
    if (j.kind === "order") {
      o = j.order_id ? await db.prepare("SELECT id, status, order_no, phone, total, advance_amount, pay_status, courier_report FROM orders WHERE id = ?").bind(j.order_id).first<OrderLite>() : null;
      // দোকানদার নিজেই কনফার্ম/বাতিল করে ফেলেছেন → আর কল নয়
      if (!o || o.status !== "new") { await closeJob(db, j, "cancelled", null); continue; }
      if (!cfg.on) { await finishJob(env, s, ps, j, { result: "off" }, now); finished++; continue; }
      if (j.attempt === 1) {
        const skip = await skipReason(db, cfg, o);
        if (skip) { await finishJob(env, s, ps, j, { result: skip }, now); finished++; continue; }
      }
      const fit = fitWindow(now, cfg.start, cfg.end);
      if (fit > now + 30_000) { await db.prepare("UPDATE call_jobs SET due_at = ?, updated_at = datetime('now') WHERE id = ?").bind(sqlTime(fit), j.id).run(); continue; }
    }
    if (!voiceReady(v)) { await finishJob(env, s, ps, j, { result: "off" }, now); finished++; continue; }
    if (!shop || shop.balance < v.minBalance) { await finishJob(env, s, ps, j, { result: "low_balance" }, now); finished++; continue; }
    const amount = o ? codAmount(o) || o.total : 1530;
    const say = fillScript(cfg.script, { shop: s.site_name || shop.name, amount, order: o?.order_no ?? "" }) + (cfg.transfer ? TRANSFER_LINE : "");
    const callbackUrl = `https://${shop.slug}.${env.PLATFORM_DOMAIN}/voice/callback/${j.id}`;
    // আগে "calling" — একই কাজ দুবার না যায় (দুটো alarm একসাথে চললেও)
    const claim = await db.prepare("UPDATE call_jobs SET status = 'calling', updated_at = datetime('now') WHERE id = ? AND status = 'queued'").bind(j.id).run();
    if (!claim.meta.changes) continue;
    const r = await placeCall(v, { callId: `${env.SHOP_ID}:${j.id}`, to: j.phone, from: num?.number || v.callerId, say, transferTo: cfg.transfer ? cfg.transferTo : undefined, callbackUrl, maxSeconds: v.maxSeconds }, env.fetcher);
    if (!r.ok) { await finishJob(env, s, ps, { ...j, status: "calling" }, { result: "failed", error: r.error }, now); finished++; continue; }
    await db.batch([
      db.prepare("UPDATE call_jobs SET provider_ref = ?, updated_at = datetime('now') WHERE id = ?").bind(r.ref ?? null, j.id),
      ...(j.order_id ? [db.prepare("UPDATE orders SET call_status = 'calling', call_attempts = ? WHERE id = ?").bind(j.attempt, j.order_id)] : []),
    ]);
    placed++;
  }
  return { placed, finished };
}

async function closeJob(db: D1Database, j: CallJob, status: "done" | "cancelled", result: string | null) {
  await db.prepare("UPDATE call_jobs SET status = ?, result = COALESCE(?, result), updated_at = datetime('now') WHERE id = ?").bind(status, result, j.id).run();
}

/**
 * অর্ডারে কোনো কাজ (কনফার্ম/বাতিল) ছাড়া কল শেষ করা: চার্জ, হিসাব, দরকার হলে আবার চেষ্টা, শেষ চেষ্টায় SMS।
 * ফেরত: পরের চেষ্টা সাজানো হলো কি না।
 */
export async function finishJob(
  env: CallEnv, s: Settings, ps: Record<string, string>, j: CallJob,
  r: { result: string; digit?: string | null; duration?: number; error?: string | null }, now = Date.now(),
): Promise<{ claimed: boolean; retried: boolean; charge: number }> {
  const db = env.DB;
  const v = voicePlatform(ps);
  const cfg = callCfg(s);
  const dur = Math.max(0, Math.round(r.duration ?? 0));
  const bridge = j.kind === "bridge";
  const charge = callCharge(v, dur, bridge ? v.bridgeRate : v.rate);
  // একবারই: calling/queued থেকে done
  const upd = await db.prepare(
    `UPDATE call_jobs SET status = 'done', result = ?, digit = ?, duration_sec = ?, charge = ?, error = ?, updated_at = datetime('now')
     WHERE id = ? AND status IN ('queued', 'calling')`,
  ).bind(r.result, r.digit ?? null, dur, charge, r.error ?? null, j.id).run();
  if (!upd.meta.changes) return { claimed: false, retried: false, charge: 0 };

  let orderNo: string | null = null;
  if (j.order_id) orderNo = (await db.prepare("SELECT order_no FROM orders WHERE id = ?").bind(j.order_id).first<{ order_no: string }>())?.order_no ?? null;
  // খরচ আর সব দোকানের হিসাব (প্ল্যাটফর্ম)
  if (charge > 0) {
    await applyLedger(env.PLATFORM_DB, env.SHOP_ID, "call_charge", -charge, `call:${j.id}`, `${bridge ? "সরাসরি কল" : "অটো কল"}${orderNo ? ` ${orderNo}` : " (টেস্ট)"} · ${dur} সেকেন্ড`);
  }
  if (r.result !== "off" && r.result !== "skipped") {
    await env.PLATFORM_DB.prepare("INSERT OR IGNORE INTO voice_calls (shop_id, job_id, order_no, phone, result, duration_sec, charge) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(env.SHOP_ID, j.id, orderNo, j.phone, r.result, dur, charge).run().catch(() => {});
  }
  if (!j.order_id || bridge) return { claimed: true, retried: false, charge };

  // আবার চেষ্টা
  const order = await db.prepare("SELECT status FROM orders WHERE id = ?").bind(j.order_id).first<{ status: string }>();
  if (RETRY.has(r.result) && j.attempt < cfg.attempts && order?.status === "new") {
    const due = fitWindow(now + cfg.gapMin * 60000, cfg.start, cfg.end);
    await db.batch([
      db.prepare("INSERT INTO call_jobs (order_id, phone, attempt, kind, due_at) VALUES (?, ?, ?, 'order', ?)").bind(j.order_id, j.phone, j.attempt + 1, sqlTime(due)),
      db.prepare("UPDATE orders SET call_status = 'queued', call_attempts = ? WHERE id = ?").bind(j.attempt, j.order_id),
    ]);
    return { claimed: true, retried: true, charge };
  }
  await db.prepare("UPDATE orders SET call_status = ?, call_attempts = ? WHERE id = ?").bind(r.result, j.attempt, j.order_id).run();
  // শেষ চেষ্টাতেও ধরেনি → SMS (দোকানের SMS চালু থাকলে)
  if (RETRY.has(r.result) && cfg.smsFallback && order?.status === "new" && s.sms_enabled === "1") {
    const o = await db.prepare("SELECT order_no, total, advance_amount, pay_status FROM orders WHERE id = ?").bind(j.order_id).first<{ order_no: string; total: number; advance_amount: number | null; pay_status: string | null }>();
    if (o) {
      const text = fillScript((s.call_sms_text || "").trim() || DEFAULT_SMS, { shop: s.site_name || "", amount: codAmount(o) || o.total, order: o.order_no });
      await sendSms(s, j.phone, text).catch(() => null);
    }
  }
  return { claimed: true, retried: false, charge };
}

/** প্রোভাইডারের ফলাফল → আমাদের ফলাফল (কী চাপল দেখে) */
export function resultOf(status: string, digit: string | null | undefined, cfg: CallCfg): string {
  if (status !== "answered") return status === "busy" ? "busy" : status === "no_answer" ? "no_answer" : "failed";
  if (digit === "1") return cfg.key1 === "confirm" ? "confirmed" : "key1";
  if (digit === "2") return cfg.key2 === "cancel" ? "cancelled" : "key2";
  if (digit === "0" && cfg.transfer) return "transfer";
  return "no_key";
}
