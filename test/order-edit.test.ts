import { beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, DB, resetDb, setStatus } from "./helpers";

beforeEach(resetDb);

async function setup() {
  await DB.batch([
    DB.prepare("INSERT INTO products (id, name, slug, price, is_active, track_stock, stock) VALUES (61, 'দোলনা', 'e-dolna', 1500, 1, 1, 10)"),
    DB.prepare("INSERT INTO products (id, name, slug, price, is_active, track_stock, stock) VALUES (62, 'বালিশ', 'e-balish', 300, 1, 1, 5)"),
    DB.prepare("INSERT INTO products (id, name, slug, price, is_active, track_stock, stock) VALUES (63, 'চাদর', 'e-chador', 450, 1, 0, 0)"),
    DB.prepare(`INSERT INTO orders (id, order_no, name, phone, address, area, subtotal, delivery_charge, total, status)
      VALUES (40, 'ORD-1040', 'ক্রেতা', '01712345678', 'মিরপুর ১০, ঢাকা', 'inside', 1800, 60, 1860, 'new')`),
    DB.prepare("INSERT INTO order_items (id, order_id, product_id, product_name, price, qty) VALUES (401, 40, 61, 'দোলনা', 1500, 1)"),
    DB.prepare("INSERT INTO order_items (id, order_id, product_id, product_name, price, qty) VALUES (402, 40, 62, 'বালিশ', 300, 1)"),
  ]);
  return adminBrowser();
}
const form = (x: [string, string][]) => new URLSearchParams([
  ["name", "ক্রেতা"], ["phone", "01712345678"], ["address", "মিরপুর ১০, ঢাকা"], ["area", "inside"], ["delivery", "60"], ["discount", "0"], ["note", ""], ...x,
]);
const order = () => DB.prepare("SELECT * FROM orders WHERE id = 40").first<Record<string, any>>();
const items = async () => (await DB.prepare("SELECT product_id, qty, price FROM order_items WHERE order_id = 40 ORDER BY id").all<{ product_id: number; qty: number; price: number }>()).results;
const stock = async (id: number) => (await DB.prepare("SELECT stock FROM products WHERE id = ?").bind(id).first<{ stock: number }>())!.stock;

describe("পুরো অর্ডার এডিট", () => {
  it("পণ্য সরানো, নতুন যোগ, পরিমাণ বদল — মোট নতুন, ইতিহাসে লেখা", async () => {
    const a = await setup();
    const detail = await (await a.fetch("/admin/orders/40")).text();
    expect(detail).toContain('href="/admin/orders/40/edit"');
    const page = await (await a.fetch("/admin/orders/40/edit")).text();
    expect(page).toContain("নতুন পণ্য যোগ করুন");
    const r = await a.fetch("/admin/orders/40/edit", { method: "POST", body: form([
      ["keep_id", "401"], ["keep_qty", "2"], ["keep_id", "402"], ["keep_qty", "1"], ["remove", "402"], ["item", "63:0"], ["qty", "1"],
    ]) });
    expect(r.status).toBe(303);
    expect(await items()).toEqual([{ product_id: 61, qty: 2, price: 1500 }, { product_id: 63, qty: 1, price: 450 }]);
    const o = (await order())!;
    expect([o.subtotal, o.delivery_charge, o.total]).toEqual([3450, 60, 3510]);
    const log = await DB.prepare("SELECT changes_json FROM order_changes WHERE order_id = 40").first<{ changes_json: string }>();
    expect(log!.changes_json).toContain("পণ্য সরানো");
    expect(log!.changes_json).toContain("পণ্য যোগ");
    expect(log!.changes_json).toContain("পরিমাণ: দোলনা");
  });

  it("কনফার্ম অর্ডারে স্টক মেলে; স্টক কম হলে আটকায়; সব পণ্য সরানো যায় না", async () => {
    const a = await setup();
    await setStatus(a, 40, "confirmed");
    expect([await stock(61), await stock(62)]).toEqual([9, 4]);
    // দোলনা ৩টা, বালিশ সরানো
    let r = await a.fetch("/admin/orders/40/edit", { method: "POST", body: form([["keep_id", "401"], ["keep_qty", "3"], ["keep_id", "402"], ["keep_qty", "1"], ["remove", "402"]]) });
    expect(r.status).toBe(303);
    expect([await stock(61), await stock(62)]).toEqual([7, 5]);
    // বেশি চাইলে আটকায়, কিছু বদলায় না
    r = await a.fetch("/admin/orders/40/edit", { method: "POST", body: form([["keep_id", "401"], ["keep_qty", "20"]]) });
    expect(r.status).toBe(422);
    expect(await r.text()).toContain("স্টকে নেই");
    expect(await stock(61)).toBe(7);
    // সব সরালে আটকায়
    r = await a.fetch("/admin/orders/40/edit", { method: "POST", body: form([["keep_id", "401"], ["keep_qty", "3"], ["remove", "401"]]) });
    expect(r.status).toBe(422);
    // বাতিল করলে পুরো স্টক ফেরত
    await setStatus(a, 40, "cancelled");
    expect([await stock(61), await stock(62)]).toEqual([10, 5]);
  });

  it("কুরিয়ারে পাঠানো অর্ডার এডিট করা যায় না", async () => {
    const a = await setup();
    await DB.prepare("UPDATE orders SET status = 'confirmed', consignment_id = 'C1' WHERE id = 40").run();
    expect((await a.fetch("/admin/orders/40/edit")).status).toBe(303);
    expect(await (await a.fetch("/admin/orders/40")).text()).not.toContain('href="/admin/orders/40/edit"');
    const r = await a.fetch("/admin/orders/40/edit", { method: "POST", body: form([["keep_id", "401"], ["keep_qty", "5"]]) });
    expect(r.status).toBe(303);
    expect((await items())[0]!.qty).toBe(1);
  });
});

describe("অসম্পূর্ণ অর্ডার", () => {
  async function draftRow() {
    await DB.batch([
      DB.prepare("INSERT INTO products (id, name, slug, price, is_active) VALUES (71, 'দোলনা', 'i-dolna', 1500, 1)"),
      DB.prepare("INSERT INTO products (id, name, slug, price, is_active) VALUES (72, 'বালিশ', 'i-balish', 300, 1)"),
      DB.prepare(`INSERT INTO incomplete_orders (id, phone, name, address, area, source, items, subtotal, status)
        VALUES (9, '01712345678', 'রহিম', 'মিরপুর ১০, ঢাকা', 'inside', 'landing', '[{"productId":71,"qty":1},{"productId":72,"qty":1}]', 1800, 'open')`),
      DB.prepare(`INSERT INTO courier_checks (phone, data, checked_at) VALUES ('01712345678', '{"total":30,"success":26,"cancelled":4,"ratio":87,"source":"steadfast"}', datetime('now'))`),
    ]);
  }
  it("তালিকায় ছোট কুরিয়ার রিপোর্ট", async () => {
    await draftRow();
    const html = await (await (await adminBrowser()).fetch("/admin/incomplete")).text();
    expect(html).toContain("cr-chip");
    expect(html).toContain("২৬/৩০");
    expect(html).toContain('id="fr-dlg"');
  });
  it("অর্ডার বানানো এডিট পাতার মতো: পণ্য সরানো, পরিমাণ, নতুন যোগ, ছাড়", async () => {
    await draftRow();
    const a = await adminBrowser();
    expect(await (await a.fetch("/admin/incomplete/9")).text()).toContain("নতুন পণ্য যোগ করুন");
    const r = await a.fetch("/admin/incomplete/9/convert", { method: "POST", body: new URLSearchParams([
      ["keep_id", "0"], ["keep_qty", "2"], ["keep_id", "1"], ["keep_qty", "1"], ["remove", "1"], ["item", "72:0"], ["qty", "3"],
      ["name", "রহিম"], ["address", "মিরপুর ১০, ঢাকা"], ["area", "inside"], ["delivery", "60"], ["discount", "100"], ["note", ""],
    ]) });
    expect(r.status).toBe(303);
    const o = (await DB.prepare("SELECT * FROM orders ORDER BY id DESC LIMIT 1").first<Record<string, any>>())!;
    expect([o.subtotal, o.delivery_charge, o.discount, o.total]).toEqual([3900, 60, 100, 3860]);
    const it2 = (await DB.prepare("SELECT product_id, qty FROM order_items WHERE order_id = ? ORDER BY id").bind(o.id).all()).results;
    expect(it2).toEqual([{ product_id: 71, qty: 2 }, { product_id: 72, qty: 3 }]);
  });
});
