import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, DB, resetDb } from "./helpers";

const set = (vals: Record<string, string>) =>
  DB.batch(Object.entries(vals).map(([k, v]) => DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, v)));

beforeEach(resetDb);
afterEach(() => DB.prepare("DELETE FROM settings WHERE key IN ('gads_id','gads_label')").run());

describe("Google Ads কনভার্সন", () => {
  it("প্যানেলে সেভ হয় (ভুল আইডি বাদ)", async () => {
    const a = await adminBrowser();
    expect(await (await a.get("/admin/settings/tracking")).text()).toContain('name="gads_id"');
    await a.post("/admin/settings/tracking", { gads_id: " aw-1234567890 ", gads_label: "AbC-D_efG12", fb_graph_version: "v26.0" });
    expect((await DB.prepare("SELECT value FROM settings WHERE key = 'gads_id'").first<{ value: string }>())?.value).toBe("AW-1234567890");
    await a.post("/admin/settings/tracking", { gads_id: "123", gads_label: "x y", fb_graph_version: "v26.0" });
    expect((await DB.prepare("SELECT value FROM settings WHERE key = 'gads_id'").first<{ value: string }>())?.value).toBe("");
  });

  it("সব পাতায় gtag config, ধন্যবাদ পাতায় টাকা আর অর্ডার নম্বরসহ conversion", async () => {
    await set({ gads_id: "AW-1234567890", gads_label: "AbC-D_efG12" });
    const b = new Browser();
    const home = await (await b.get("/")).text();
    expect(home).toContain("gtag/js?id=AW-1234567890");
    expect(home).toContain("gtag('config','AW-1234567890')");
    expect((await b.order()).status).toBe(303);
    const o = (await DB.prepare("SELECT order_no, total FROM orders ORDER BY id DESC LIMIT 1").first<{ order_no: string; total: number }>())!;
    const thanks = await (await b.get("/thanks")).text();
    expect(thanks).toContain(`gtag('event','conversion',{"send_to":"AW-1234567890/AbC-D_efG12","value":${o.total},"currency":"BDT","transaction_id":"${o.order_no}"})`);
  });

  it("Purchase গার্ড চালু থাকলেও Google কনভার্সন ধন্যবাদ পাতায় যায় (Facebook-এর Purchase যায় না)", async () => {
    await set({ gads_id: "AW-1234567890", gads_label: "AbC-D_efG12", purchase_guard: "1", fb_pixel_id: "123456789012345" });
    const b = new Browser();
    await b.order({ phone: "01712345691" });
    const thanks = await (await b.get("/thanks")).text();
    expect(thanks).toContain("gtag('event','conversion'");
    expect(thanks).not.toContain("'Purchase'");
  });

  it("Enhanced conversions: ফোনের হ্যাশ যায়, আসল নম্বর না; gclid অর্ডারে জমা থাকে", async () => {
    await set({ gads_id: "AW-1234567890", gads_label: "AbC-D_efG12" });
    const b = new Browser();
    await b.get("/?utm_source=google&gclid=Cj0KCQtest_123-abc");
    await b.get("/"); // চিহ্ন ছাড়া পাতা ঘুরে
    await b.order({ phone: "01712345692" });
    const thanks = await (await b.get("/thanks")).text();
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("+8801712345692")))].map((x) => x.toString(16).padStart(2, "0")).join("");
    expect(thanks).toContain(`gtag('set','user_data',{"sha256_phone_number":"${hash}"})`);
    expect(thanks.indexOf("user_data")).toBeLessThan(thanks.indexOf("'conversion'"));
    expect(thanks).not.toContain("+8801712345692");
    const o = (await DB.prepare("SELECT click_id FROM orders ORDER BY id DESC LIMIT 1").first<{ click_id: string | null }>())!;
    expect(o.click_id).toBe("gclid:Cj0KCQtest_123-abc");
    const a = await adminBrowser();
    const id = (await DB.prepare("SELECT id FROM orders ORDER BY id DESC LIMIT 1").first<{ id: number }>())!.id;
    expect(await (await a.get(`/admin/orders/${id}`)).text()).toContain("Google ক্লিক আইডি");
  });

  it("লেবেল না থাকলে conversion যায় না", async () => {
    await set({ gads_id: "AW-1234567890", gads_label: "" });
    const b = new Browser();
    await b.order({ phone: "01712345690" });
    expect(await (await b.get("/thanks")).text()).not.toContain("'conversion'");
  });
});
