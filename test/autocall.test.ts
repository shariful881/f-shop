import { env, runInDurableObject, SELF } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, DB, DEMO_SHOP_ID, resetDb, shopStub } from "./helpers";
import { callCfg, callCharge, fitWindow, hmacHex, resultOf, voicePlatform } from "../src/shop/lib/autocall";
import { clearSettingsCache } from "../src/platform/billing";
import { hashPassword } from "../src/shop/lib/auth";
import type { ShopDO } from "../src/shop/shop-do";

const P = "https://ourdomain.com";

async function setVoice(over: Record<string, string> = {}) {
  const vals = { vc_on: "1", vc_mode: "test", vc_rate: "1.5", vc_pulse: "60", vc_min_balance: "10", vc_number_fee: "500", vc_gateway_url: "", vc_gateway_key: "", ...over };
  await env.PLATFORM_DB.batch(Object.entries(vals).map(([k, v]) => env.PLATFORM_DB.prepare("INSERT INTO platform_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, v)));
  clearSettingsCache();
}
async function setShopCall(over: Record<string, string> = {}) {
  const vals = { call_on: "1", call_who: "all", call_delay_min: "0", call_start: "00:00", call_end: "00:00", call_attempts: "2", call_gap_min: "15", call_key1: "confirm", call_key2: "cancel", ...over };
  await DB.batch(Object.entries(vals).map(([k, v]) => DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, v)));
}
const setBalance = (n: number) => env.PLATFORM_DB.prepare("UPDATE shops SET balance = ? WHERE id = ?").bind(n, DEMO_SHOP_ID).run();
const balance = async () => (await env.PLATFORM_DB.prepare("SELECT balance FROM shops WHERE id = ?").bind(DEMO_SHOP_ID).first<{ balance: number }>())!.balance;
const runAlarm = () => runInDurableObject(shopStub(), (i: ShopDO) => i.alarm());
async function addOrder(phone = "01812345678") {
  return (await DB.prepare(`INSERT INTO orders (order_no, name, phone, address, area, subtotal, delivery_charge, total, status) VALUES ('A1', 'সুমাইয়া', ?, 'বগুড়া', 'outside', 500, 120, 620, 'new') RETURNING id`).bind(phone).first<{ id: number }>())!.id;
}
async function addJob(orderId: number | null, status = "queued", attempt = 1) {
  return (await DB.prepare(`INSERT INTO call_jobs (order_id, phone, attempt, kind, status, due_at) VALUES (?, '01812345678', ?, ?, ?, datetime('now', '-1 minute')) RETURNING id`)
    .bind(orderId, attempt, orderId ? "order" : "test", status).first<{ id: number }>())!.id;
}

beforeEach(async () => {
  await resetDb();
  await env.PLATFORM_DB.prepare("DELETE FROM voice_numbers").run();
  await env.PLATFORM_DB.prepare("DELETE FROM voice_calls").run();
  await env.PLATFORM_DB.prepare("DELETE FROM ledger WHERE type IN ('call_charge','number_setup','number_refund')").run();
  await DB.prepare("DELETE FROM settings WHERE key LIKE 'call_%'").run();
  await setVoice();
  await setBalance(100);
});

describe("হিসাব", () => {
  it("পালস ধরে চার্জ, পুরো টাকায় উপরে গোল; না ধরলে ০", () => {
    const v = voicePlatform({ vc_rate: "1.5", vc_pulse: "60", vc_mode: "gateway" });
    expect(callCharge(v, 0)).toBe(0);
    expect(callCharge(v, 1)).toBe(2);
    expect(callCharge(v, 60)).toBe(2);
    expect(callCharge(v, 61)).toBe(3);
    const v6 = voicePlatform({ vc_rate: "1", vc_pulse: "6", vc_mode: "gateway" });
    expect(callCharge(v6, 20)).toBe(1); // ২৪ সে. = ০.৪ → ১
  });
  it("কলের সময়ের বাইরে হলে পরের সকাল", () => {
    // ঢাকা রাত ১১টা = ১৭:০০ UTC → পরদিন ৯টা = ০৩:০০ UTC
    const at = fitWindow(Date.UTC(2026, 11, 14, 17, 0), "09:00", "21:00");
    expect(new Date(at).toISOString()).toBe("2026-12-15T03:00:00.000Z");
    // ভিতরে থাকলে একই
    expect(fitWindow(Date.UTC(2026, 11, 14, 6, 0), "09:00", "21:00")).toBe(Date.UTC(2026, 11, 14, 6, 0));
    // ভোর ৫টা → সেদিনই ৯টা
    expect(new Date(fitWindow(Date.UTC(2026, 11, 13, 23, 0), "09:00", "21:00")).toISOString()).toBe("2026-12-14T03:00:00.000Z");
  });
  it("কী চাপলো → ফলাফল", () => {
    const cfg = callCfg({ call_key1: "confirm", call_key2: "note" } as any);
    expect(resultOf("answered", "1", cfg)).toBe("confirmed");
    expect(resultOf("answered", "2", cfg)).toBe("key2");
    expect(resultOf("answered", "0", cfg)).toBe("no_key"); // ০ চালু নয়
    expect(resultOf("no_answer", null, cfg)).toBe("no_answer");
  });
});

describe("অর্ডার এলে অটো কল (টেস্ট মোড)", () => {
  it("অর্ডারে কল সাজায়, alarm-এ কল যায়, ১ চাপলে কনফার্ম + চার্জ", async () => {
    await setShopCall();
    const r = await new Browser().order();
    expect(r.status).toBeLessThan(400);
    const o = await DB.prepare("SELECT id, status, call_status FROM orders ORDER BY id DESC LIMIT 1").first<{ id: number; status: string; call_status: string }>();
    const job = await DB.prepare("SELECT * FROM call_jobs WHERE order_id = ?").bind(o!.id).first<{ id: number; status: string }>();
    expect(job?.status).toBe("queued");
    expect(o?.call_status).toBe("queued");

    await runAlarm();
    expect((await DB.prepare("SELECT status FROM call_jobs WHERE id = ?").bind(job!.id).first<{ status: string }>())!.status).toBe("calling");

    const a = await adminBrowser();
    const list = await (await a.get("/admin/call?tab=log")).text();
    expect(list).toContain(`/admin/orders/call-sim/${job!.id}`);
    await a.post(`/admin/orders/call-sim/${job!.id}`, { r: "1" });
    const after = await DB.prepare("SELECT status, call_status FROM orders WHERE id = ?").bind(o!.id).first<{ status: string; call_status: string }>();
    expect(after).toEqual({ status: "confirmed", call_status: "confirmed" });
    expect(await balance()).toBe(100); // টেস্ট মোডে টাকা কাটে না
    const vc = await env.PLATFORM_DB.prepare("SELECT result FROM voice_calls WHERE shop_id = ?").bind(DEMO_SHOP_ID).first<{ result: string }>();
    expect(vc!.result).toBe("confirmed");
    // তালিকায় ব্যাজ
    expect(await (await a.get("/admin/orders?status=confirmed&range=all")).text()).toContain("call-pill");
    // একই ফলাফল আবার এলে কিছু হয় না
    await a.post(`/admin/orders/call-sim/${job!.id}`, { r: "1" });
    expect((await env.PLATFORM_DB.prepare("SELECT COUNT(*) n FROM voice_calls WHERE shop_id = ?").bind(DEMO_SHOP_ID).first<{ n: number }>())!.n).toBe(1);
  });

  it("বন্ধ থাকলে কল সাজায় না", async () => {
    await setShopCall({ call_on: "0" });
    await new Browser().order();
    expect((await DB.prepare("SELECT COUNT(*) n FROM call_jobs").first<{ n: number }>())!.n).toBe(0);
  });

  it("না ধরলে আবার চেষ্টা; শেষবারও না ধরলে থামে, চার্জ নেই", async () => {
    await setShopCall({ call_attempts: "2" });
    const id = await addOrder();
    const j1 = await addJob(id, "calling");
    const a = await adminBrowser();
    await a.post(`/admin/orders/call-sim/${j1}`, { r: "no_answer" });
    const j2 = await DB.prepare("SELECT id, attempt, status FROM call_jobs WHERE order_id = ? AND id != ?").bind(id, j1).first<{ id: number; attempt: number; status: string }>();
    expect(j2).toMatchObject({ attempt: 2, status: "queued" });
    await DB.prepare("UPDATE call_jobs SET status = 'calling' WHERE id = ?").bind(j2!.id).run();
    await a.post(`/admin/orders/call-sim/${j2!.id}`, { r: "no_answer" });
    expect((await DB.prepare("SELECT COUNT(*) n FROM call_jobs WHERE order_id = ?").bind(id).first<{ n: number }>())!.n).toBe(2);
    expect((await DB.prepare("SELECT call_status FROM orders WHERE id = ?").bind(id).first<{ call_status: string }>())!.call_status).toBe("no_answer");
    expect(await balance()).toBe(100);
  });

  it("দোকানদার নিজেই কনফার্ম করলে কল যায় না; ব্যালেন্স কম হলে কল যায় না", async () => {
    await setShopCall();
    const id = await addOrder();
    const j = await addJob(id);
    await DB.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").bind(id).run();
    await runAlarm();
    expect((await DB.prepare("SELECT status FROM call_jobs WHERE id = ?").bind(j).first<{ status: string }>())!.status).toBe("cancelled");

    await DB.prepare("UPDATE orders SET status = 'new' WHERE id = ?").bind(id).run();
    const j2 = await addJob(id, "queued", 2);
    await setBalance(5);
    await runAlarm();
    expect((await DB.prepare("SELECT result FROM call_jobs WHERE id = ?").bind(j2).first<{ result: string }>())!.result).toBe("low_balance");
  });
});

describe("গেটওয়ের ফলাফল (সই যাচাই)", () => {
  it("ভুল সইয়ে 401; ঠিক সইয়ে ২ চাপলে বাতিল", async () => {
    await setVoice({ vc_mode: "gateway", vc_gateway_url: "https://voice.example.com", vc_gateway_key: "k3y-secret" });
    await setShopCall();
    const id = await addOrder();
    const j = await addJob(id, "calling");
    const body = JSON.stringify({ status: "answered", digit: "2", duration: 25 });
    const post = (sig: string) => SELF.fetch(`https://shop.test/voice/callback/${j}`, { method: "POST", body, headers: { "content-type": "application/json", "x-voice-signature": sig } });
    expect((await post("00")).status).toBe(401);
    expect((await post(await hmacHex("k3y-secret", body))).status).toBe(200);
    expect((await DB.prepare("SELECT status, call_status FROM orders WHERE id = ?").bind(id).first())).toEqual({ status: "cancelled", call_status: "cancelled" });
    expect(await balance()).toBe(98);
    // আবার এলে 409, দ্বিতীয় চার্জ নয়
    expect((await post(await hmacHex("k3y-secret", body))).status).toBe(409);
    expect(await balance()).toBe(98);
  });

  it("টেস্ট মোডে বাইরের callback চলে না", async () => {
    const id = await addOrder();
    const j = await addJob(id, "calling");
    const r = await SELF.fetch(`https://shop.test/voice/callback/${j}`, { method: "POST", body: "{}", headers: { "x-voice-signature": "x" } });
    expect(r.status).toBe(403);
  });
});

describe("প্যানেল আর নিজস্ব নম্বর", () => {
  it("সেটিংস সেভ; নম্বরের আবেদনে সেটআপ ফি; সুপার অ্যাডমিন চালু / বাতিলে ফেরত", async () => {
    const a = await adminBrowser();
    const page = await (await a.get("/admin/call")).text();
    expect(page).toContain("অটো কল চালু");
    expect(page).toContain("৳১.৫");
    await a.post("/admin/call", { call_on: "1", call_who: "risky", call_attempts: "3", call_start: "10:00", call_end: "20:00", call_transfer: "1", call_transfer_to: "01711111111" });
    const s = await DB.prepare("SELECT key, value FROM settings WHERE key IN ('call_on','call_who','call_attempts','call_transfer_to')").all<{ key: string; value: string }>();
    expect(Object.fromEntries(s.results.map((r) => [r.key, r.value]))).toEqual({ call_on: "1", call_who: "risky", call_attempts: "3", call_transfer_to: "01711111111" });

    await setBalance(600);
    await a.post("/admin/call/number", { forward_to: "01711111111", agree: "1" });
    expect(await balance()).toBe(100);
    const n = await env.PLATFORM_DB.prepare("SELECT id, status FROM voice_numbers WHERE shop_id = ?").bind(DEMO_SHOP_ID).first<{ id: number; status: string }>();
    expect(n!.status).toBe("requested");
    // দ্বিতীয় আবেদন নয়
    await a.post("/admin/call/number", { forward_to: "01711111111", agree: "1" });
    expect(await balance()).toBe(100);

    await env.PLATFORM_DB.prepare("INSERT OR REPLACE INTO super_admins (id, email, password_hash) VALUES (1, 'boss@test.com', ?)").bind(await hashPassword("bosspass123", 1000)).run();
    const sb = new Browser();
    await sb.fetch("/super/login", { method: "POST", base: P, body: new URLSearchParams({ email: "boss@test.com", password: "bosspass123" }) } as RequestInit);
    const sp = await (await sb.fetch("/super/voice", { base: P } as RequestInit)).text();
    expect(sp).toContain("নম্বরের আবেদন (১)");
    await sb.fetch(`/super/voice/numbers/${n!.id}/reject`, { method: "POST", base: P, body: new URLSearchParams({ reason: "স্টক নেই" }) } as RequestInit);
    expect(await balance()).toBe(600);

    await a.post("/admin/call/number", { forward_to: "01711111111", agree: "1" });
    const n2 = await env.PLATFORM_DB.prepare("SELECT id FROM voice_numbers WHERE shop_id = ? AND status = 'requested'").bind(DEMO_SHOP_ID).first<{ id: number }>();
    await sb.fetch(`/super/voice/numbers/${n2!.id}/activate`, { method: "POST", base: P, body: new URLSearchParams({ number: "09612345678" }) } as RequestInit);
    expect((await env.PLATFORM_DB.prepare("SELECT number, status FROM voice_numbers WHERE id = ?").bind(n2!.id).first())).toEqual({ number: "09612345678", status: "active" });
    expect(await (await a.get("/admin/call?tab=number")).text()).toContain("09612345678");

    // দাম বদল
    await sb.fetch("/super/voice/settings", { method: "POST", base: P, body: new URLSearchParams({ vc_on: "1", vc_mode: "test", vc_rate: "0.8", vc_pulse: "30", vc_min_balance: "20", vc_number_fee: "300", vc_max_seconds: "90" }) } as RequestInit);
    clearSettingsCache();
    const ps = await env.PLATFORM_DB.prepare("SELECT key, value FROM platform_settings WHERE key IN ('vc_rate','vc_pulse','vc_number_fee')").all<{ key: string; value: string }>();
    expect(Object.fromEntries(ps.results.map((r) => [r.key, r.value]))).toEqual({ vc_rate: "0.8", vc_pulse: "30", vc_number_fee: "300" });
  });

});


describe("প্যানেলের ফোন (ব্রাউজারে কল)", () => {
  const J = (a: Browser, path: string, data: Record<string, unknown> = {}) =>
    a.fetch(path, { method: "POST", body: JSON.stringify(data), headers: { "content-type": "application/json" } });

  it("বন্ধ থাকলে কনফিগ off; টেস্ট মোডে চালু, পাসওয়ার্ড নেই", async () => {
    const a = await adminBrowser();
    await setVoice({ vc_on: "0" });
    expect(await (await a.get("/admin/phone/config")).json()).toMatchObject({ on: false });
    await setVoice();
    const c = await (await a.get("/admin/phone/config")).json() as any;
    expect(c).toMatchObject({ on: true, test: true, incoming: false, pass: "" });
  });

  it("আসল মোড: নিজস্ব নম্বর থাকলে তার SIP দিয়ে কল আসে, না থাকলে সাধারণ অ্যাকাউন্ট (শুধু কল যায়)", async () => {
    await setVoice({ vc_mode: "gateway", vc_gateway_url: "https://voice.example.com", vc_gateway_key: "k", vc_sip_wss: "wss://sip.example.com", vc_sip_domain: "sip.example.com", vc_sip_user: "shared", vc_sip_pass: "sp", vc_caller_id: "09600000000" });
    const a = await adminBrowser();
    expect(await (await a.get("/admin/phone/config")).json()).toMatchObject({ on: true, test: false, user: "shared", incoming: false, number: "09600000000" });
    await env.PLATFORM_DB.prepare("INSERT INTO voice_numbers (shop_id, number, status, sip_user, sip_pass) VALUES (?, '09612345678', 'active', 'shop1', 'p1')").bind(DEMO_SHOP_ID).run();
    expect(await (await a.get("/admin/phone/config")).json()).toMatchObject({ user: "shop1", pass: "p1", incoming: true, number: "09612345678" });
  });

  it("বাইরে কল: অর্ডার চিনে নেয়, সার্ভারের ঘড়িতে সময়, রেট ধরে চার্জ একবার", async () => {
    await setVoice({ vc_mode: "gateway", vc_gateway_url: "https://voice.example.com", vc_gateway_key: "k", vc_web_rate: "1", vc_sip_wss: "wss://sip.example.com", vc_sip_domain: "sip.example.com", vc_sip_user: "u", vc_sip_pass: "p" });
    const id = await addOrder();
    const a = await adminBrowser();
    const r = await (await J(a, "/admin/phone/calls", { direction: "out", number: "+8801812345678" })).json() as any;
    expect(r).toMatchObject({ ok: true, orderId: id, number: "01812345678", name: "সুমাইয়া" });
    await J(a, `/admin/phone/calls/${r.id}/answer`);
    // ৯০ সেকেন্ড আগে ধরা হয়েছিল ধরে নিই
    await DB.prepare("UPDATE phone_calls SET answered_at = datetime('now', '-90 seconds'), last_ping = datetime('now', '-10 seconds') WHERE id = ?").bind(r.id).run();
    const e = await (await J(a, `/admin/phone/calls/${r.id}/end`)).json() as any;
    expect(e.result).toBe("talked");
    expect(e.duration).toBeGreaterThanOrEqual(89);
    expect(e.charge).toBe(2); // ২ মিনিট × ১
    expect(await balance()).toBe(98);
    await J(a, `/admin/phone/calls/${r.id}/end`);
    expect(await balance()).toBe(98);
  });

  it("ব্রাউজার চুপ হয়ে গেলে শেষ জানানোর ৪৫ সেকেন্ড পর্যন্তই গোনা", async () => {
    await setVoice({ vc_mode: "gateway", vc_gateway_url: "https://voice.example.com", vc_gateway_key: "k", vc_web_rate: "1", vc_pulse: "1", vc_sip_wss: "wss://sip.example.com", vc_sip_domain: "sip.example.com", vc_sip_user: "u", vc_sip_pass: "p" });
    const a = await adminBrowser();
    const r = await (await J(a, "/admin/phone/calls", { direction: "out", number: "01812345678" })).json() as any;
    await J(a, `/admin/phone/calls/${r.id}/answer`);
    await DB.prepare("UPDATE phone_calls SET answered_at = datetime('now', '-600 seconds'), last_ping = datetime('now', '-500 seconds') WHERE id = ?").bind(r.id).run();
    const e = await (await J(a, `/admin/phone/calls/${r.id}/end`)).json() as any;
    // ১০০ সেকেন্ড চলেছে + ৪৫ সেকেন্ড ছাড়; দুই কোয়েরির মাঝে সেকেন্ড পার হলে ±১ হতে পারে
    expect(e.duration).toBeGreaterThanOrEqual(144);
    expect(e.duration).toBeLessThanOrEqual(146);
  });

  it("আসা কল না ধরলে মিস কল, খরচ নেই; ব্যালেন্স কম হলে বাইরে কল নয়", async () => {
    await setVoice({ vc_mode: "gateway", vc_gateway_url: "https://voice.example.com", vc_gateway_key: "k", vc_sip_wss: "wss://sip.example.com", vc_sip_domain: "sip.example.com", vc_sip_user: "u", vc_sip_pass: "p" });
    const a = await adminBrowser();
    const r = await (await J(a, "/admin/phone/calls", { direction: "in", number: "8801912345678" })).json() as any;
    expect((await (await J(a, `/admin/phone/calls/${r.id}/end`, { reason: "" })).json() as any).result).toBe("missed");
    await setBalance(5);
    const no = await J(a, "/admin/phone/calls", { direction: "out", number: "01812345678" });
    expect(no.status).toBe(402);
  });

  it("বিস্তারিত: নম্বরের অর্ডার, কল আর SMS", async () => {
    const id = await addOrder();
    await DB.prepare("INSERT INTO sms_logs (order_id, event, phone, message, status) VALUES (?, 'confirmed', '01812345678', 'আপনার অর্ডার কনফার্ম', 'sent')").bind(id).run();
    await DB.prepare("INSERT INTO phone_calls (direction, number, status, result, duration_sec, user_name) VALUES ('out', '01812345678', 'ended', 'talked', 75, 'মালিক')").run();
    const a = await adminBrowser();
    const h = await (await a.get("/admin/phone/lookup?number=01812345678")).text();
    expect(h).toContain("সুমাইয়া");
    expect(h).toContain("A1");
    expect(h).toContain("আপনার অর্ডার কনফার্ম");
    expect(h).toContain("কথা হয়েছে");
    // অর্ডারের তালিকায় কলের বোতামে অর্ডার নম্বর
    expect(await (await a.get("/admin/orders")).text()).toContain(`data-order="${id}"`);
  });
});
