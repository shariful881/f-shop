import { beforeEach, describe, expect, it } from "vitest";
import { env } from "cloudflare:test";
import { adminBrowser, DEMO_SHOP_ID, resetDb } from "./helpers";
import { verifyMail } from "../src/platform/verify";
import { clearShopCache } from "../src/platform/resolve";

const P = env.PLATFORM_DB;
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

beforeEach(async () => {
  await resetDb();
  await P.prepare("DELETE FROM verify_codes").run();
  await P.prepare("UPDATE shops SET email_verified = 0, owner_email = 'owner@test.com' WHERE id = ?").bind(DEMO_SHOP_ID).run();
  clearShopCache();
});

describe("ইমেইল যাচাই — ৬ অঙ্কের কোড", () => {
  it("ইমেইলে কোড আর বাটন দুটোই", () => {
    const m = verifyMail("bn", "আমার দোকান", "https://x.test/verify/email?t=abc", undefined, "https://sellxbd.com", "482915");
    expect(m.html).toContain("482915");
    expect(m.html).toContain("ইমেইল যাচাই করুন");
    expect(m.text).toContain("আপনার যাচাই কোড: 482915");
  });

  it("ভুল কোডে আটকায়, ঠিক কোডে যাচাই → অভিনন্দন → ড্যাশবোর্ড", async () => {
    await P.prepare("INSERT INTO verify_codes (shop_id, kind, code_hash, target, expires_at) VALUES (?, 'email', ?, 'code:owner@test.com', datetime('now', '+1 day'))")
      .bind(DEMO_SHOP_ID, await sha(`${DEMO_SHOP_ID}:email:482915`)).run();
    const a = await adminBrowser();
    const page = await (await a.fetch("/admin/verify-email")).text();
    expect(page).toContain("৬ অঙ্কের কোড");
    expect(page).toContain('autocomplete="one-time-code"');
    expect(await (await a.fetch("/admin/verify-email/status")).json()).toEqual({ verified: false });

    const bad = await a.fetch("/admin/verify-email", { method: "POST", body: new URLSearchParams({ code: "111111" }) });
    expect(bad.status).toBe(422);
    expect(await bad.text()).toContain("কোড মেলেনি");

    const ok = await a.fetch("/admin/verify-email", { method: "POST", body: new URLSearchParams({ code: "৪৮২৯১৫" }) });
    expect(ok.status).toBe(303);
    expect(ok.headers.get("location")).toBe("/admin/verify-email/done");
    expect((await P.prepare("SELECT email_verified FROM shops WHERE id = ?").bind(DEMO_SHOP_ID).first<{ email_verified: number }>())!.email_verified).toBe(1);
    const done = await (await a.fetch("/admin/verify-email/done")).text();
    expect(done).toContain("অভিনন্দন");
    expect(done).toContain('data-ve-go="/admin"');
    expect((await a.fetch("/admin/verify-email")).status).toBe(303);
  });

  it("৫ বার ভুল হলে নতুন কোড লাগে", async () => {
    await P.prepare("INSERT INTO verify_codes (shop_id, kind, code_hash, target, expires_at) VALUES (?, 'email', ?, 'code:owner@test.com', datetime('now', '+1 day'))")
      .bind(DEMO_SHOP_ID, await sha(`${DEMO_SHOP_ID}:email:482915`)).run();
    const a = await adminBrowser();
    for (let i = 0; i < 5; i++) await a.fetch("/admin/verify-email", { method: "POST", body: new URLSearchParams({ code: "000000" }) });
    const r = await a.fetch("/admin/verify-email", { method: "POST", body: new URLSearchParams({ code: "482915" }) });
    expect(r.status).toBe(422);
    expect(await r.text()).toContain("নতুন কোড পাঠান");
  });
});
