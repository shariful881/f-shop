/**
 * সুপার অ্যাডমিন → অটো কল: রেট (প্রতি মিনিট), পালস, ন্যূনতম ব্যালেন্স, নিজস্ব নম্বরের সেটআপ ফি, প্রোভাইডার;
 * দোকানের নম্বরের আবেদন (নম্বর বসিয়ে চালু / বাতিল করে টাকা ফেরত); সব দোকানের সাম্প্রতিক কল আর আয়।
 */
import type { Hono } from "hono";
import { bn, dhakaTime } from "../shop/lib/format";
import { str, toInt } from "../shop/lib/http";
import { normalizePhone } from "../shop/lib/phone";
import { callCharge, voicePlatform, voiceReady, RESULT_LABEL } from "../shop/lib/autocall";
import { applyLedger, clearSettingsCache, platformSettings } from "./billing";
import type { PCtx, PEnv } from "./lib";
import { Card } from "./super-views";
import { PHONE_RESULT } from "../shop/lib/softphone";

type Helpers = {
  page: (c: PCtx, title: string, active: string, body: unknown, status?: 200 | 404 | 422, actions?: unknown) => Promise<Response>;
  allowed: (c: PCtx, perm: string) => boolean;
  forbidden: (c: PCtx) => Response;
  flash: (c: PCtx, type: "ok" | "error", text: string) => void;
  audit: (c: PCtx, action: string, targetType: string | null, targetId: string | null, detail?: string) => Promise<void>;
};

type NumRow = { id: number; shop_id: string; number: string | null; sip_user?: string | null; sip_pass?: string | null; status: string; setup_fee: number; forward_to: string | null; note: string | null; requested_at: string; activated_at: string | null; shop_name: string | null; shop_slug: string | null };
type CallRow = { shop_id: string; order_no: string | null; phone: string; result: string; duration_sec: number; charge: number; created_at: string; shop_name: string | null };
type Stat = { calls: number; secs: number | null; revenue: number | null; shops: number };

const taka = (n: number) => `৳${bn(Math.round(n * 100) / 100)}`;
const NUM_STATUS: Record<string, string> = { requested: "আবেদন", active: "চালু", rejected: "বাতিল", released: "ছেড়ে দেওয়া" };

export const VoicePage = (p: { s: Record<string, string>; canEdit: boolean; pending: NumRow[]; numbers: NumRow[]; calls: CallRow[]; stat: Stat }) => {
  const v = voicePlatform(p.s);
  const has = (k: string) => !!(p.s[k] || "").trim();
  return (
    <>
      <div class="sa-kpis">
        <div class="sa-kpi"><div class="sa-kpi-label">অবস্থা</div><div class="sa-kpi-value">{voiceReady(v) ? (v.mode === "test" ? "টেস্ট মোড" : "চালু") : "বন্ধ"}</div></div>
        <div class="sa-kpi"><div class="sa-kpi-label">৩০ দিনে কল</div><div class="sa-kpi-value">{bn(p.stat.calls)}</div></div>
        <div class="sa-kpi"><div class="sa-kpi-label">মিনিট</div><div class="sa-kpi-value">{bn(Math.ceil((p.stat.secs ?? 0) / 60))}</div></div>
        <div class="sa-kpi"><div class="sa-kpi-label">কল থেকে আয়</div><div class="sa-kpi-value">{taka(p.stat.revenue ?? 0)}</div></div>
        <div class="sa-kpi"><div class="sa-kpi-label">যেসব দোকান কল করেছে</div><div class="sa-kpi-value">{bn(p.stat.shops)}</div></div>
      </div>
      <div class="sa-grid-2">
        <form method="post" action="/super/voice/settings">
          <Card title="দাম আর প্রোভাইডার">
            <fieldset disabled={!p.canEdit} class="sa-form" style="border:0;padding:0;margin:0">
              <label class="sa-check"><input type="checkbox" name="vc_on" value="1" checked={v.on} /> সব দোকানের জন্য অটো কল চালু</label>
              <label>প্রতি মিনিটের দাম (টাকা)</label>
              <input type="number" name="vc_rate" step="0.01" min="0" max="100" value={String(v.rate)} />
              <label>পালস (সেকেন্ড)</label>
              <select name="vc_pulse">{[1, 6, 10, 15, 30, 60].map((n) => <option value={n} selected={v.pulse === n}>{bn(n)} সেকেন্ড</option>)}</select>
              <small class="sa-muted">যেমন রেট {taka(v.rate)}/মিনিট, পালস {bn(v.pulse)} সে. হলে ২০ সেকেন্ডের কল = {taka(callCharge(v, 20))}, ৪৫ সেকেন্ড = {taka(callCharge(v, 45))}। না ধরলে খরচ নেই। টাকা উপরে গোল হয়।</small>
              <label>প্যানেলের ফোন: বাইরে কলের দাম (টাকা/মিনিট)</label>
              <input type="number" name="vc_web_rate" step="0.01" min="0" max="100" value={String(v.webRate)} />
              <label>প্যানেলের ফোন: নিজস্ব নম্বরে আসা কলের দাম (টাকা/মিনিট, ০ = ফ্রি)</label>
              <input type="number" name="vc_in_rate" step="0.01" min="0" max="100" value={String(v.inRate)} />
              <label>প্যানেলের ফোনে একটা কলের সর্বোচ্চ হিসাব (সেকেন্ড)</label>
              <input type="number" name="vc_web_max_seconds" min="60" max="7200" value={String(v.webMaxSeconds)} />
              <label>দোকানের ন্যূনতম ব্যালেন্স (এর কমে কল যাবে না)</label>
              <input type="number" name="vc_min_balance" min="0" max="10000" value={String(v.minBalance)} />
              <label>নিজস্ব নম্বরের এককালীন সেটআপ ফি (টাকা)</label>
              <input type="number" name="vc_number_fee" min="0" max="100000" value={String(v.setupFee)} />
              <label>একটা কলের সর্বোচ্চ সময় (সেকেন্ড)</label>
              <input type="number" name="vc_max_seconds" min="30" max="300" value={String(v.maxSeconds)} />
              <hr />
              <label>মোড</label>
              <select name="vc_mode">
                <option value="test" selected={v.mode === "test"}>টেস্ট — আসল কল যায় না, চার্জ নেই</option>
                <option value="gateway" selected={v.mode === "gateway"}>আসল — কল গেটওয়ে দিয়ে</option>
              </select>
              <label>গেটওয়ের URL</label>
              <input type="url" name="vc_gateway_url" value={p.s.vc_gateway_url || ""} placeholder="https://voice.example.com/api" />
              <label>গেটওয়ের গোপন চাবি {has("vc_gateway_key") && <small class="sa-muted">(দেওয়া আছে — বদলাতে নতুনটা লিখুন)</small>}</label>
              <input type="password" name="vc_gateway_key" value="" placeholder={has("vc_gateway_key") ? "••••••••" : ""} autocomplete="new-password" />
              {has("vc_gateway_key") && <label class="sa-check"><input type="checkbox" name="vc_gateway_key_clear" value="1" /> চাবি মুছে ফেলুন</label>}
              <label>সাধারণ কলার আইডি (যাদের নিজস্ব নম্বর নেই)</label>
              <input type="text" name="vc_caller_id" value={p.s.vc_caller_id || ""} placeholder="09XXXXXXXXX" />
              <hr />
              <p class="sa-muted"><small><b>প্যানেলের ফোন (ব্রাউজারে কল)</b> — প্রোভাইডারের SIP-over-WebSocket (WebRTC) তথ্য। দোকানের নিজস্ব নম্বরের আলাদা SIP অ্যাকাউন্ট নম্বর চালুর সময় দেবেন; এখানেরটা সাধারণ অ্যাকাউন্ট (নিজস্ব নম্বর নেই এমন দোকান এটা দিয়ে শুধু কল করে)।</small></p>
              <label>SIP WebSocket (wss://)</label>
              <input type="text" name="vc_sip_wss" value={p.s.vc_sip_wss || ""} placeholder="wss://sip.example.com:7443" />
              <label>SIP ডোমেইন</label>
              <input type="text" name="vc_sip_domain" value={p.s.vc_sip_domain || ""} placeholder="sip.example.com" />
              <label>সাধারণ SIP ইউজার</label>
              <input type="text" name="vc_sip_user" value={p.s.vc_sip_user || ""} autocomplete="off" />
              <label>সাধারণ SIP পাসওয়ার্ড {has("vc_sip_pass") && <small class="sa-muted">(দেওয়া আছে — বদলাতে নতুনটা লিখুন)</small>}</label>
              <input type="password" name="vc_sip_pass" value="" placeholder={has("vc_sip_pass") ? "••••••••" : ""} autocomplete="new-password" />
              {has("vc_sip_pass") && <label class="sa-check"><input type="checkbox" name="vc_sip_pass_clear" value="1" /> পাসওয়ার্ড মুছে ফেলুন</label>}
              <small class="sa-muted">গেটওয়ে চুক্তি: POST {"{URL}"}/calls (Bearer চাবি) → ফলাফল আসে দোকানের /voice/callback/&lt;id&gt;-এ, X-Voice-Signature = HMAC-SHA256(body, চাবি)। বিস্তারিত প্রজেক্টের F-Shop-auto-call-plan.md-এ।</small>
              <button class="sa-btn">সেভ করুন</button>
            </fieldset>
          </Card>
        </form>

        <Card title={`নম্বরের আবেদন (${bn(p.pending.length)})`}>
          {!p.pending.length ? <p class="sa-muted">নতুন আবেদন নেই।</p> : p.pending.map((n) => (
            <div class="sa-voice-req">
              <strong>{n.shop_name ?? n.shop_id}</strong> <small class="sa-muted">{n.shop_slug} · {dhakaTime(n.requested_at)} · ফি {taka(n.setup_fee)}</small>
              <div><small>ফিরতি কল যাবে: {n.forward_to || "—"}</small>{n.note && <div><small class="sa-muted">পছন্দ: {n.note}</small></div>}</div>
              <form method="post" action={`/super/voice/numbers/${n.id}/activate`} class="sa-voice-row">
                <input type="text" name="number" placeholder="বরাদ্দ নম্বর, যেমন 09612345678" required />
                <input type="text" name="sip_user" placeholder="এই নম্বরের SIP ইউজার" autocomplete="off" />
                <input type="password" name="sip_pass" placeholder="SIP পাসওয়ার্ড" autocomplete="new-password" />
                <button class="sa-btn sa-btn-sm">নম্বর বসিয়ে চালু</button>
              </form>
              <form method="post" action={`/super/voice/numbers/${n.id}/reject`} class="sa-voice-row">
                <input type="text" name="reason" placeholder="বাতিলের কারণ (দোকান দেখবে)" />
                <button class="sa-btn sa-btn-ghost sa-btn-sm">বাতিল + টাকা ফেরত</button>
              </form>
            </div>
          ))}
        </Card>
      </div>

      <Card title="সব নিজস্ব নম্বর">
        {!p.numbers.length ? <p class="sa-muted">এখনো নেই।</p> : (
          <div class="sa-table-wrap"><table class="sa-table">
            <thead><tr><th>দোকান</th><th>নম্বর</th><th>অবস্থা</th><th>ফিরতি কল</th><th>চালু</th><th></th></tr></thead>
            <tbody>{p.numbers.map((n) => (
              <tr>
                <td>{n.shop_name ?? n.shop_id}<br /><small class="sa-muted">{n.shop_slug}</small></td>
                <td>{n.number || "—"}</td><td>{NUM_STATUS[n.status] ?? n.status}</td><td>{n.forward_to || "—"}</td>
                <td><small>{n.activated_at ? dhakaTime(n.activated_at) : "—"}</small></td>
                <td>{n.status === "active" && <>
                  <form method="post" action={`/super/voice/numbers/${n.id}/sip`} class="sa-voice-row">
                    <input type="text" name="sip_user" value={n.sip_user || ""} placeholder="SIP ইউজার" autocomplete="off" />
                    <input type="password" name="sip_pass" value="" placeholder={n.sip_pass ? "SIP পাসওয়ার্ড (দেওয়া আছে)" : "SIP পাসওয়ার্ড"} autocomplete="new-password" />
                    <button class="sa-btn sa-btn-sm">SIP সেভ</button>
                  </form>
                  <form method="post" action={`/super/voice/numbers/${n.id}/release`}><button class="sa-btn sa-btn-ghost sa-btn-sm">ছেড়ে দিন</button></form></>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>

      <Card title="সাম্প্রতিক কল (সব দোকান)">
        {!p.calls.length ? <p class="sa-muted">এখনো কোনো কল নেই।</p> : (
          <div class="sa-table-wrap"><table class="sa-table">
            <thead><tr><th>সময়</th><th>দোকান</th><th>অর্ডার / নম্বর</th><th>ফলাফল</th><th>সময়কাল</th><th>চার্জ</th></tr></thead>
            <tbody>{p.calls.map((r) => (
              <tr><td><small>{dhakaTime(r.created_at)}</small></td><td>{r.shop_name ?? r.shop_id}</td><td>{r.order_no ?? (r.result.includes(":") ? (r.result.startsWith("in:") ? "আসা কল" : "প্যানেল থেকে কল") : "টেস্ট")}<br /><small>{r.phone}</small></td>
                <td>{RESULT_LABEL[r.result] ?? PHONE_RESULT[r.result.split(":")[1] ?? ""] ?? r.result}</td><td>{bn(r.duration_sec)} সে.</td><td>{taka(r.charge)}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
    </>
  );
};

export function registerSuperVoice(app: Hono<PEnv>, h: Helpers) {
  app.get("/voice", async (c) => {
    if (!h.allowed(c, "voice")) return h.forbidden(c);
    const db = c.env.PLATFORM_DB;
    const s = await platformSettings(db, true);
    const [nums, calls, stat] = await Promise.all([
      db.prepare("SELECT n.*, s.name shop_name, s.slug shop_slug FROM voice_numbers n LEFT JOIN shops s ON s.id = n.shop_id ORDER BY n.id DESC LIMIT 300").all<NumRow>(),
      db.prepare("SELECT v.*, s.name shop_name FROM voice_calls v LEFT JOIN shops s ON s.id = v.shop_id ORDER BY v.id DESC LIMIT 100").all<CallRow>(),
      db.prepare("SELECT COUNT(*) calls, SUM(duration_sec) secs, SUM(charge) revenue, COUNT(DISTINCT shop_id) shops FROM voice_calls WHERE created_at >= datetime('now','-30 days')").first<Stat>(),
    ]);
    return h.page(c, "অটো কল", "voice", <VoicePage s={s} canEdit={h.allowed(c, "settings")} pending={nums.results.filter((n) => n.status === "requested")}
      numbers={nums.results.filter((n) => n.status !== "requested")} calls={calls.results} stat={stat ?? { calls: 0, secs: 0, revenue: 0, shops: 0 }} />);
  });

  app.post("/voice/settings", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const b = await c.req.parseBody();
    const db = c.env.PLATFORM_DB;
    const numStr = (k: string, d: number, lo: number, hi: number, dec = 0) => {
      const x = Number(str(b[k], 20));
      const v = Number.isFinite(x) && str(b[k], 20) !== "" ? Math.min(hi, Math.max(lo, x)) : d;
      return String(dec ? Math.round(v * 100) / 100 : Math.round(v));
    };
    const url = str(b.vc_gateway_url, 300).replace(/\/+$/, "");
    if (url && !/^https:\/\/[^\s/]+\.[^\s]+$/.test(url)) { h.flash(c, "error", "গেটওয়ের URL https:// দিয়ে শুরু হতে হবে"); return c.redirect("/super/voice", 303); }
    const vals: [string, string][] = [
      ["vc_on", b.vc_on === "1" ? "1" : "0"],
      ["vc_mode", b.vc_mode === "gateway" ? "gateway" : "test"],
      ["vc_rate", numStr("vc_rate", 1, 0, 100, 2)],
      ["vc_pulse", String([1, 6, 10, 15, 30, 60].includes(toInt(b.vc_pulse, 60)) ? toInt(b.vc_pulse, 60) : 60)],
      ["vc_min_balance", numStr("vc_min_balance", 10, 0, 10000)],
      ["vc_number_fee", numStr("vc_number_fee", 500, 0, 100000)],
      ["vc_max_seconds", numStr("vc_max_seconds", 90, 30, 300)],
      ["vc_web_rate", numStr("vc_web_rate", 1, 0, 100, 2)],
      ["vc_in_rate", numStr("vc_in_rate", 0, 0, 100, 2)],
      ["vc_web_max_seconds", numStr("vc_web_max_seconds", 1800, 60, 7200)],
      ["vc_sip_domain", str(b.vc_sip_domain, 120).replace(/[^a-zA-Z0-9.:-]/g, "")],
      ["vc_sip_user", str(b.vc_sip_user, 80)],
      ["vc_gateway_url", url],
      ["vc_caller_id", str(b.vc_caller_id, 20).replace(/[^\d+]/g, "")],
    ];
    const wss = str(b.vc_sip_wss, 300);
    if (wss && !/^wss:\/\/[^\s/]+\.[^\s]+$/.test(wss)) { h.flash(c, "error", "SIP WebSocket ঠিকানা wss:// দিয়ে শুরু হতে হবে"); return c.redirect("/super/voice", 303); }
    vals.push(["vc_sip_wss", wss]);
    if (b.vc_sip_pass_clear === "1") vals.push(["vc_sip_pass", ""]);
    else { const k = str(b.vc_sip_pass, 200); if (k) vals.push(["vc_sip_pass", k]); }
    if (b.vc_gateway_key_clear === "1") vals.push(["vc_gateway_key", ""]);
    else { const k = str(b.vc_gateway_key, 300); if (k) vals.push(["vc_gateway_key", k]); }
    if (vals.find(([k]) => k === "vc_mode")![1] === "gateway" && (!url || !(vals.find(([k]) => k === "vc_gateway_key")?.[1] ?? (await platformSettings(db, true)).vc_gateway_key))) {
      h.flash(c, "error", "আসল মোডে গেটওয়ের URL আর চাবি দুটোই লাগবে"); return c.redirect("/super/voice", 303);
    }
    const before = await platformSettings(db, true);
    await db.batch(vals.map(([k, v]) => db.prepare("INSERT INTO platform_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, v)));
    clearSettingsCache();
    const changed = vals.filter(([k, v]) => (before[k] ?? "") !== v).map(([k, v]) => (k === "vc_gateway_key" || k === "vc_sip_pass" ? `${k}: ${v ? "বদলেছে" : "মোছা"}` : `${k}: ${before[k] ?? ""} → ${v}`));
    if (changed.length) await h.audit(c, "settings.voice", "settings", null, changed.join(", "));
    h.flash(c, "ok", "অটো কলের সেটিংস সেভ হয়েছে।");
    return c.redirect("/super/voice", 303);
  });

  const notify = async (c: PCtx, shopId: string, title: string, body: string) => {
    try { await c.env.SHOP.getByName(shopId).pushNotice({ title, body, url: "/admin/call?tab=number", tag: "voice-number" }); } catch {}
  };
  const load = (c: PCtx) => c.env.PLATFORM_DB.prepare("SELECT * FROM voice_numbers WHERE id = ?").bind(toInt(c.req.param("id"))).first<NumRow>();

  app.post("/voice/numbers/:id{[0-9]+}/activate", async (c) => {
    if (!h.allowed(c, "voice")) return h.forbidden(c);
    const n = await load(c);
    if (!n || n.status !== "requested") { h.flash(c, "error", "আবেদনটা আর অপেক্ষায় নেই"); return c.redirect("/super/voice", 303); }
    const body = await c.req.parseBody();
    const raw = str(body.number, 20).replace(/[\s-]/g, "");
    const number = /^(\+?880|0)\d{9,11}$/.test(raw) ? raw : normalizePhone(raw);
    if (!number) { h.flash(c, "error", "নম্বরটা ঠিক নয়"); return c.redirect("/super/voice", 303); }
    const used = await c.env.PLATFORM_DB.prepare("SELECT 1 FROM voice_numbers WHERE number = ? AND status = 'active'").bind(number).first();
    if (used) { h.flash(c, "error", "এই নম্বর আরেক দোকানে চালু আছে"); return c.redirect("/super/voice", 303); }
    await c.env.PLATFORM_DB.prepare("UPDATE voice_numbers SET number = ?, sip_user = ?, sip_pass = ?, status = 'active', activated_at = datetime('now'), updated_at = datetime('now') WHERE id = ? AND status = 'requested'")
      .bind(number, str(body.sip_user, 80) || null, str(body.sip_pass, 200) || null, n.id).run();
    await h.audit(c, "voice.number_activate", "shop", n.shop_id, number);
    await notify(c, n.shop_id, "আপনার নিজস্ব নম্বর চালু হয়েছে", `${number} — অটো কল এখন এই নম্বর থেকে যাবে।`);
    h.flash(c, "ok", `${number} চালু হলো।`);
    return c.redirect("/super/voice", 303);
  });

  app.post("/voice/numbers/:id{[0-9]+}/reject", async (c) => {
    if (!h.allowed(c, "voice")) return h.forbidden(c);
    const n = await load(c);
    if (!n || n.status !== "requested") { h.flash(c, "error", "আবেদনটা আর অপেক্ষায় নেই"); return c.redirect("/super/voice", 303); }
    const reason = str((await c.req.parseBody()).reason, 200);
    const r = await c.env.PLATFORM_DB.prepare("UPDATE voice_numbers SET status = 'rejected', note = ?, updated_at = datetime('now') WHERE id = ? AND status = 'requested'").bind(reason || n.note, n.id).run();
    if (r.meta.changes && n.setup_fee > 0) await applyLedger(c.env.PLATFORM_DB, n.shop_id, "number_refund", n.setup_fee, `num:${n.id}`, "নিজস্ব নম্বরের সেটআপ ফি ফেরত");
    await h.audit(c, "voice.number_reject", "shop", n.shop_id, reason);
    await notify(c, n.shop_id, "নম্বরের আবেদন বাতিল", `${reason || "এখন নম্বর দেওয়া যাচ্ছে না"} — সেটআপ ফি ব্যালেন্সে ফেরত দেওয়া হয়েছে।`);
    h.flash(c, "ok", "বাতিল করে টাকা ফেরত দেওয়া হয়েছে।");
    return c.redirect("/super/voice", 303);
  });

  app.post("/voice/numbers/:id{[0-9]+}/sip", async (c) => {
    if (!h.allowed(c, "voice")) return h.forbidden(c);
    const n = await load(c);
    if (!n || n.status !== "active") return c.redirect("/super/voice", 303);
    const b = await c.req.parseBody();
    const pass = str(b.sip_pass, 200);
    await c.env.PLATFORM_DB.prepare("UPDATE voice_numbers SET sip_user = ?, sip_pass = COALESCE(?, sip_pass), updated_at = datetime('now') WHERE id = ?")
      .bind(str(b.sip_user, 80) || null, pass || null, n.id).run();
    await h.audit(c, "voice.number_sip", "shop", n.shop_id, `${n.number}: SIP ${pass ? "ইউজার/পাসওয়ার্ড" : "ইউজার"} বদল`);
    h.flash(c, "ok", "SIP তথ্য সেভ হয়েছে।");
    return c.redirect("/super/voice", 303);
  });

  app.post("/voice/numbers/:id{[0-9]+}/release", async (c) => {
    if (!h.allowed(c, "voice")) return h.forbidden(c);
    const n = await load(c);
    if (!n || n.status !== "active") return c.redirect("/super/voice", 303);
    await c.env.PLATFORM_DB.prepare("UPDATE voice_numbers SET status = 'released', updated_at = datetime('now') WHERE id = ?").bind(n.id).run();
    await h.audit(c, "voice.number_release", "shop", n.shop_id, n.number ?? "");
    h.flash(c, "ok", "নম্বর ছেড়ে দেওয়া হলো।");
    return c.redirect("/super/voice", 303);
  });
}
