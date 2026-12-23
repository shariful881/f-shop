import { beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, countOrders, DB, lastOrder, resetDb, setStatus } from "./helpers";

beforeEach(resetDb);

const set = (kv: Record<string, string>) =>
  DB.batch(Object.entries(kv).map(([k, v]) => DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, v)));
const second = () =>
  DB.prepare("INSERT OR IGNORE INTO products (id, name, slug, price, is_active) VALUES (902, 'অন্য পণ্য', 'onno-ponno', 500, 1)").run();
const confirmLast = async () => { const o = (await lastOrder())!; await setStatus(await adminBrowser(), o.id, "confirmed"); return o; };

describe("অর্ডার সুরক্ষা", () => {
  it("একই পণ্য ২৪ ঘণ্টায় আবার নয়, অন্য পণ্য যায় (শুরুর নিয়ম)", async () => {
    await second();
    const b = new Browser();
    await b.order({ phone: "01712345678" });
    await confirmLast();
    const r = await b.order({ phone: "01712345678" });
    expect(r.status).toBe(403);
    expect(await r.text()).toContain("কিছুক্ষণ আগেই অর্ডার করেছেন");
    expect((await b.order({ phone: "01712345678", product_id: 902 })).status).toBe(303);
    expect(await countOrders()).toBe(2);
  });

  it("সময় পার হলে একই পণ্য আবার যায়; বাতিল অর্ডার হিসাবে ধরা হয় না", async () => {
    const b = new Browser();
    await b.order({ phone: "01712345678" });
    const o = await confirmLast();
    await DB.prepare("UPDATE orders SET created_at = datetime('now', '-25 hours') WHERE id = ?").bind(o.id).run();
    expect((await b.order({ phone: "01712345678" })).status).toBe(303);
    const o2 = (await lastOrder())!;
    await setStatus(await adminBrowser(), o2.id, "cancelled");
    expect((await b.order({ phone: "01712345678" })).status).toBe(303);
  });

  it("অন্য পণ্যও আটকানো যায় (চালু করলে), নিজের মেসেজ আর কল/WhatsApp বাটন", async () => {
    await second();
    await set({ guard_other: "1", guard_other_hours: "72", guard_msg: "আজ আর অর্ডার নয়, ফোন দিন", contact_phone: "01811112222", whatsapp: "01922223333" });
    const b = new Browser();
    await b.order({ phone: "01712345678" });
    await confirmLast();
    const r = await b.order({ phone: "01712345678", product_id: 902 });
    expect(r.status).toBe(403);
    const html = await r.text();
    expect(html).toContain("আজ আর অর্ডার নয়, ফোন দিন");
    expect(html).toContain('href="tel:01811112222"');
    expect(html).toContain("https://wa.me/8801922223333");
    await set({ guard_buttons: "0" });
    expect(await (await b.order({ phone: "01712345678", product_id: 902 })).text()).not.toContain("alert-actions");
  });

  it("আগের অর্ডার কনফার্মের নিয়ম বন্ধ করা যায়", async () => {
    await second();
    await set({ guard_pending: "0" });
    const b = new Browser();
    await b.order({ phone: "01712345678" });
    expect((await b.order({ phone: "01712345678", product_id: 902 })).status).toBe(303);
  });

  it("আটকানো অর্ডার কারণসহ অসম্পূর্ণ তালিকায় যায়, সেখান থেকে অর্ডার বানানো যায়, পরে অর্ডার হলে সরে যায়", async () => {
    const b = new Browser();
    await b.order({ phone: "01712345678" });
    await b.order({ phone: "01712345678", name: "করিম মিয়া" });
    const row = await DB.prepare("SELECT * FROM incomplete_orders WHERE phone = '01712345678'").first<any>();
    expect(row).toMatchObject({ status: "open", block_reason: "pending", name: "করিম মিয়া" });
    const a = await adminBrowser();
    const list = await (await a.get("/admin/incomplete")).text();
    expect(list).toContain("আটকানো: আগের অর্ডার কনফার্ম হয়নি");
    const page = await (await a.get(`/admin/incomplete/${row.id}`)).text();
    expect(page).toContain("অর্ডার সুরক্ষার নিয়মে আটকেছে");
    // ব্লক করা নম্বর
    await DB.prepare("INSERT INTO blacklist_entries (type, value, reason) VALUES ('phone', '01799999999', 'manual')").run();
    await new Browser().order({ phone: "01799999999" });
    expect((await DB.prepare("SELECT block_reason FROM incomplete_orders WHERE phone = '01799999999'").first<any>()).block_reason).toBe("blocked");
  });

  it("সেটিংসে 'অর্ডার সুরক্ষা' অংশ; সেভ হয়, বাতিলের টিক শুরুতে বন্ধ", async () => {
    const a = await adminBrowser();
    const html = await (await a.get("/admin/settings/checkout")).text();
    for (const s of ["অর্ডার সুরক্ষা", 'name="guard_same_hours"', 'name="guard_other"', 'name="guard_msg"', 'name="block_cancelled"', 'name="max_qty"']) expect(html).toContain(s);
    expect(html).not.toMatch(/name="block_cancelled" value="1" checked/);
    await a.post("/admin/settings/checkout", { _section: "checkout", guard_form: "1", guard_same: "1", guard_same_hours: "48", guard_msg: "নিজের লেখা", block_cancelled: "1", max_qty: "3" });
    const { results } = await DB.prepare("SELECT key, value FROM settings WHERE key IN ('guard_pending','guard_same','guard_same_hours','guard_other','guard_msg','block_cancelled','max_qty')").all<{ key: string; value: string }>();
    expect(Object.fromEntries(results.map((r) => [r.key, r.value]))).toEqual({
      guard_pending: "0", guard_same: "1", guard_same_hours: "48", guard_other: "0", guard_msg: "নিজের লেখা", block_cancelled: "1", max_qty: "3",
    });
  });
});
