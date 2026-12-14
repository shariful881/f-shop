/**
 * প্যানেলের ফোন (ব্রাউজারে কল) — /admin/phone/*
 * অর্ডার দেখার অনুমতি যাদের আছে (মালিক, ম্যানেজার, অর্ডার স্টাফ) সবাই ব্যবহার করতে পারে।
 */
import type { Hono } from "hono";
import type { AppEnv, Ctx } from "../env";
import { platformSettings } from "../../platform/billing";
import { voicePlatform } from "../lib/autocall";
import { answerPhoneCall, closeStalePhoneCalls, endPhoneCall, localNumber, lookupNumber, phoneConfig, pingPhoneCall, startPhoneCall } from "../lib/softphone";
import { hitRateLimit } from "../lib/order-guard";
import { PhoneLookupView } from "../views/softphone";

const toId = (v: string | undefined) => { const n = Number.parseInt(v ?? "", 10); return Number.isFinite(n) && n > 0 ? n : 0; };
const me = (c: Ctx) => ({ id: c.var.admin!.id, name: c.var.admin!.name || c.var.admin!.email });
async function json(c: Ctx): Promise<Record<string, unknown>> {
  try { return (await c.req.json()) as Record<string, unknown>; } catch { return {}; }
}

export function registerPhone(admin: Hono<AppEnv>) {
  admin.get("/phone/config", async (c) => {
    c.header("cache-control", "no-store");
    const ps = await platformSettings(c.env.PLATFORM_DB);
    const cfg = await phoneConfig(c.env.PLATFORM_DB, c.env.SHOP_ID, ps);
    await closeStalePhoneCalls(c.env.DB, c.env.PLATFORM_DB, c.env.SHOP_ID, voicePlatform(ps)).catch(() => {});
    return c.json({ ...cfg, me: me(c).name });
  });

  /** কল শুরু: বাইরে (ডায়াল প্যাড/অর্ডার থেকে) বা ভিতরে (নিজস্ব নম্বরে কল এল) */
  admin.post("/phone/calls", async (c) => {
    const b = await json(c);
    const direction = b.direction === "in" ? "in" : "out";
    const number = localNumber(String(b.number ?? ""));
    if (!number) return c.json({ ok: false, message: "নম্বর ঠিক নয়" }, 400);
    if (!(await hitRateLimit(c.env.DB, `phone:${direction}:${c.var.admin!.id}`, 60, 600))) return c.json({ ok: false, message: "খুব দ্রুত অনেক কল — একটু পরে চেষ্টা করুন" }, 429);
    const ps = await platformSettings(c.env.PLATFORM_DB);
    const cfg = await phoneConfig(c.env.PLATFORM_DB, c.env.SHOP_ID, ps);
    if (!cfg.on) return c.json({ ok: false, message: "প্যানেলের ফোন চালু নেই" }, 403);
    const r = await startPhoneCall(c.env.DB, c.env.PLATFORM_DB, c.env.SHOP_ID, voicePlatform(ps), { direction, number, orderId: toId(String(b.order_id ?? "")) || null, user: me(c) });
    if (!r.ok) return c.json(r, 402);
    const who = await c.env.DB.prepare("SELECT name FROM orders WHERE phone = ? AND name != '' ORDER BY id DESC LIMIT 1").bind(number).first<{ name: string }>();
    return c.json({ ok: true, id: r.id, orderId: r.orderId, number, name: who?.name && !/^[\d\s+০-৯-]*$/.test(who.name) ? who.name : null });
  });

  admin.post("/phone/calls/:id{[0-9]+}/answer", async (c) => {
    await answerPhoneCall(c.env.DB, toId(c.req.param("id")), me(c));
    return c.json({ ok: true });
  });
  admin.post("/phone/calls/:id{[0-9]+}/ping", async (c) => {
    await pingPhoneCall(c.env.DB, toId(c.req.param("id")));
    return c.json({ ok: true });
  });
  admin.post("/phone/calls/:id{[0-9]+}/end", async (c) => {
    const b = await json(c);
    const v = voicePlatform(await platformSettings(c.env.PLATFORM_DB));
    const r = await endPhoneCall(c.env.DB, c.env.PLATFORM_DB, c.env.SHOP_ID, v, toId(c.req.param("id")), String(b.reason ?? ""));
    return c.json({ ok: !!r, result: r?.result ?? null, duration: r?.duration_sec ?? 0, charge: r?.charge ?? 0 });
  });

  /** নম্বরের সব তথ্য — কল চলার সময় পপআপে (HTML টুকরো) */
  admin.get("/phone/lookup", async (c) => {
    const number = localNumber(c.req.query("number") ?? "");
    if (!number) return c.text("নম্বর ঠিক নয়", 400);
    c.header("cache-control", "no-store");
    return c.html(String(<PhoneLookupView l={await lookupNumber(c.env.DB, number)} />));
  });
}
