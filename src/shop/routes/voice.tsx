/**
 * অটো কলের ফলাফল (প্রোভাইডার → দোকান): POST /voice/callback/<job>
 * সই যাচাই (HMAC), তারপর ১ → কনফার্ম, ২ → বাতিল — দোকানের পুরো নিয়মে (স্টক, বিলিং, Purchase, SMS)।
 */
import { Hono } from "hono";
import type { AppEnv, Ctx } from "../env";
import { platformSettings } from "../../platform/billing";
import { callCfg, finishJob, hmacHex, resultOf, safeEqual, voicePlatform, type CallJob } from "../lib/autocall";
import { applyStatus } from "./admin";

export const voice = new Hono<AppEnv>();

export type CallReport = { status: string; digit?: string | null; duration?: number; error?: string | null };

/** একটা কলের ফলাফল প্রয়োগ — একবারই (একই ফলাফল দুবার এলে কিছু হয় না) */
export async function handleCallResult(c: Ctx, jobId: number, rep: CallReport): Promise<{ ok: boolean; result?: string; message?: string }> {
  const job = await c.env.DB.prepare("SELECT * FROM call_jobs WHERE id = ?").bind(jobId).first<CallJob>();
  if (!job || job.status !== "calling") return { ok: false, message: "কলটা চলমান নেই" };
  const s = c.var.settings;
  const ps = await platformSettings(c.env.PLATFORM_DB);
  const cfg = callCfg(s);
  const result = job.kind === "bridge"
    ? (rep.status === "answered" ? "talked" : rep.status === "agent_no_answer" ? "agent_no_answer" : rep.status === "busy" ? "busy" : rep.status === "no_answer" ? "no_answer" : "failed")
    : resultOf(rep.status, rep.digit, cfg);
  const env = { DB: c.env.DB, PLATFORM_DB: c.env.PLATFORM_DB, SHOP_ID: c.env.SHOP_ID, PLATFORM_DOMAIN: c.env.PLATFORM_DOMAIN };
  const fin = await finishJob(env, s, ps, job, { result, digit: rep.digit ?? null, duration: rep.duration, error: rep.error ?? null });
  if (!fin.claimed) return { ok: false, message: "আগেই শেষ হয়েছে" };
  if (job.kind === "bridge") return { ok: true, result };
  if (job.order_id && (result === "confirmed" || result === "cancelled")) {
    const o = await c.env.DB.prepare("SELECT status FROM orders WHERE id = ?").bind(job.order_id).first<{ status: string }>();
    if (o?.status === "new") {
      // বেলের ইতিহাসে "কে করল" = অটো কল
      c.set("admin", { id: 0, email: "", name: "অটো কল", role: "owner" });
      const r = await applyStatus(c, job.order_id, result === "confirmed" ? "confirmed" : "cancelled");
      if (!r.ok) {
        // স্টক নেই ইত্যাদি — অর্ডার নতুনেই থাকে, দোকানদার দেখে নেবেন
        await c.env.DB.prepare("UPDATE orders SET call_status = ? WHERE id = ?").bind(result === "confirmed" ? "key1" : "key2", job.order_id).run();
        return { ok: true, result, message: r.message };
      }
    }
  }
  if (fin.retried) await c.env.REMINDERS?.schedule();
  return { ok: true, result };
}

voice.post("/callback/:id{[0-9]+}", async (c) => {
  const v = voicePlatform(await platformSettings(c.env.PLATFORM_DB));
  if (v.mode !== "gateway" || !v.key) return c.json({ error: "gateway off" }, 403);
  const raw = await c.req.text();
  if (raw.length > 4000) return c.json({ error: "too large" }, 413);
  const sig = (c.req.header("x-voice-signature") || "").toLowerCase();
  if (!sig || !safeEqual(sig, await hmacHex(v.key, raw))) return c.json({ error: "bad signature" }, 401);
  let b: { status?: unknown; digit?: unknown; duration?: unknown; error?: unknown } = {};
  try { b = JSON.parse(raw); } catch { return c.json({ error: "bad json" }, 400); }
  const status = typeof b.status === "string" ? b.status : "failed";
  const digit = typeof b.digit === "string" && /^[0-9*#]$/.test(b.digit) ? b.digit : null;
  const duration = Number.isFinite(Number(b.duration)) ? Math.min(3600, Math.max(0, Math.round(Number(b.duration)))) : 0;
  const r = await handleCallResult(c, Number(c.req.param("id")), { status, digit, duration, error: typeof b.error === "string" ? b.error.slice(0, 300) : null });
  return c.json(r, r.ok ? 200 : 409);
});
