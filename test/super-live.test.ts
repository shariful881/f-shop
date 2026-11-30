import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, DEMO_SHOP_ID, lastOrder, resetDb, setStatus } from "./helpers";
import { hashPassword } from "../src/shop/lib/auth";
import { clearSettingsCache } from "../src/platform/billing";
import { clearShopCache } from "../src/platform/resolve";

const P = "https://ourdomain.com";
const pdb = () => env.PLATFORM_DB;

async function member(email: string, role: string) {
  await pdb().prepare("INSERT OR REPLACE INTO super_admins (email, name, role, password_hash, active) VALUES (?, ?, ?, ?, 1)")
    .bind(email, email.split("@")[0], role, await hashPassword("teampass123", 1000)).run();
  const b = new Browser();
  const r = await b.fetch("/super/login", { method: "POST", base: P, body: new URLSearchParams({ email, password: "teampass123" }) } as RequestInit);
  expect(r.status).toBe(303);
  return b;
}
const live = async (b: Browser) => {
  const r = await b.fetch("/super/live", { base: P } as RequestInit);
  expect(r.status).toBe(200);
  expect(r.headers.get("cache-control")).toContain("no-store");
  return (await r.json()) as Record<string, any>;
};

beforeEach(async () => {
  await resetDb();
  await pdb().batch([
    pdb().prepare("DELETE FROM ledger"), pdb().prepare("DELETE FROM topups"), pdb().prepare("DELETE FROM super_admins"),
    pdb().prepare("UPDATE shops SET status = 'active', balance = 0, confirmed_orders = 0, last_order_at = NULL WHERE id = ?").bind(DEMO_SHOP_ID),
  ]);
  clearShopCache();
  clearSettingsCache();
});

describe("সুপার অ্যাডমিন লাইভ", () => {
  it("নতুন কনফার্ম অর্ডার আর রিচার্জ অনুরোধ /super/live-এ আসে; প্যানেলে লাইভ বার আর স্ক্রিপ্ট", async () => {
    const b = await member("owner@t.com", "owner");
    const before = await live(b);
    expect(before.ordersToday).toBe(0);
    expect(before.lastOrder).toBeNull();
    expect(before.topups).toBe(0);

    const a = await adminBrowser();
    await new Browser().order({ phone: "01712345678" });
    await setStatus(a, (await lastOrder())!.id, "confirmed");
    await pdb().prepare("INSERT INTO topups (shop_id, amount, method, sender, trx_id) VALUES (?, 999, 'bkash', '01700000000', 'TRXLIVE1')").bind(DEMO_SHOP_ID).run();

    const after = await live(b);
    expect(after.ordersToday).toBe(1);
    expect(after.orders30).toBe(1);
    expect(after.lastOrder.name).toBeTruthy();
    expect(after.topups).toBe(1);
    expect(after.lastTopup.amount).toBe(999);
    expect(after.shops).toBe(before.shops);

    const html = await (await b.fetch("/super", { base: P } as RequestInit)).text();
    expect(html).toContain("data-live-state");
    expect(html).toContain("data-snd-btn");
    expect(html).toContain('data-live="ordersToday"');
    expect(html).toContain("/js/super-live.js");
  });

  it("রিচার্জের তথ্য শুধু যাদের রিচার্জ দেখার অনুমতি আছে; লগইন ছাড়া পাওয়া যায় না", async () => {
    const s = await member("sup@t.com", "support");
    const d = await live(s);
    expect(d.topups).toBeUndefined();
    expect(d.lastTopup).toBeUndefined();
    expect(typeof d.shops).toBe("number");
    const anon = await new Browser().fetch("/super/live", { base: P, redirect: "manual" } as RequestInit);
    expect(anon.status).not.toBe(200);
  });
});
