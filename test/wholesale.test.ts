import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, countOrders, DB, DEMO_SHOP_ID, lastOrder, resetDb, shopStub } from "./helpers";
import { clearShopCache } from "../src/platform/resolve";
import { syncVariants } from "../src/shop/lib/products";
import { sheetBlocks, unitPrice } from "../src/shop/lib/wholesale";

const live = async (status = "live") => {
  await env.PLATFORM_DB.prepare("INSERT INTO custom_projects (key, client_name, shop_id, status, preview_token) VALUES ('femitex', 'ফেমিটেক্স', ?, ?, 'abcdef0123456789abcdef0123456789')").bind(DEMO_SHOP_ID, status).run();
  clearShopCache();
};
const SHOP = { shop_name: "মা ফ্যাশন", owner_name: "করিম", phone: "01811223344", password: "dokan123", shop_type: "কাপড়ের দোকান", district: "বগুড়া", address: "নিউ মার্কেট, শেরপুর রোড", area: "outside" };
let admin: Browser;
let ids: Record<string, number>;
const join = async (over: Record<string, string> = {}) => { const b = new Browser(); const r = await b.post("/register", { ...SHOP, ...over }); expect(r.status).toBe(303); return b; };
const CHECKOUT = { name: "করিম", phone: "01811223344", address: "নিউ মার্কেট, বগুড়া", area: "outside", note: "" };

beforeEach(async () => {
  await resetDb();
  await live();
  await DB.prepare("DELETE FROM product_variants").run();
  await DB.prepare("DELETE FROM products").run();
  await DB.prepare("DELETE FROM categories").run();
  admin = await adminBrowser();
  expect((await admin.post("/admin/wholesale/samples", {})).status).toBe(303);
  // পুরনো টেস্টগুলো রং বেছে নেওয়ার পণ্যে: ব্রা-তে রং অপশন যোগ
  const bra = (await DB.prepare("SELECT id FROM products WHERE slug = 'sample-cotton-bra'").first<{ id: number }>())!.id;
  const options = [{ name: "রং", values: ["কালো", "স্কিন", "মেরুন"] }, { name: "সাইজ", values: ["34", "36"] }];
  await DB.prepare("UPDATE products SET options_json = ? WHERE id = ?").bind(JSON.stringify(options), bra).run();
  await syncVariants(DB as unknown as D1Database, bra, options);
  const { results } = await DB.prepare("SELECT v.id, v.label, p.id pid FROM product_variants v JOIN products p ON p.id = v.product_id WHERE p.slug = 'sample-cotton-bra'").all<{ id: number; label: string; pid: number }>();
  ids = Object.fromEntries(results.map((r) => [r.label, r.id]));
  ids.pid = results[0]!.pid;
});
afterEach(async () => { await env.PLATFORM_DB.prepare("DELETE FROM custom_projects").run(); clearShopCache(); });

const sheet = (b: Browser, q: Record<string, number | string>) => b.post("/sheet", { product_id: ids.pid!, ...Object.fromEntries(Object.entries(q).map(([l, n]) => [`q_${ids[l]}`, n])) });

describe("পাইকারি সাইট (femitex)", () => {
  it("লগইন ছাড়া কোথাও দাম যায় না — HTML, Pixel, JSON, ফিড", async () => {
    await DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('fb_pixel_id', '123456')").run();
    // সহজে ধরার মতো দাম
    await DB.prepare("UPDATE products SET price = 7531 WHERE slug = 'sample-cotton-bra'").run();
    await DB.prepare("UPDATE wholesale_rules SET tiers_json = '[{\"min\":60,\"price\":6420}]' WHERE product_id = ?").bind(ids.pid).run();
    const leak = /7,?531|৭,?৫৩১|6,?420|৬,?৪২০/;
    const cat = (await DB.prepare("SELECT category_id c FROM products WHERE id = ?").bind(ids.pid).first<{ c: number }>())!.c;
    const g = new Browser();
    for (const path of ["/", `/c/${cat}`, "/search", "/search?q=ব্রা", "/product/sample-cotton-bra", "/p/sample-cotton-bra", "/cart", "/checkout", "/account", "/thanks", "/feed.xml", "/feed.csv", "/sitemap.xml", "/login", "/register", "/track", "/sample-cotton-bra"]) {
      const r = await g.get(path);
      expect(r.status, path).toBeLessThan(500);
      expect(await r.text(), path).not.toMatch(leak);
    }
    const v = ids["কালো / 34"]!;
    for (const path of ["/cart/add", "/cart/qty", "/coupon/check", "/t/draft", "/t/ic", "/sheet", "/order"]) {
      const r = await g.post(path, { product_id: ids.pid!, variant_id: v, qty: 1, coupon: "X", source: "landing", event_id: "ic_12345678", ...CHECKOUT }, { accept: "application/json" });
      expect(r.status, path).toBeLessThan(500);
      expect(await r.text(), path).not.toMatch(leak);
    }
    expect(await countOrders()).toBe(0);
    // লগইন করলে দেখা যায়
    const b = await join();
    for (const path of ["/", "/search", "/product/sample-cotton-bra"]) expect(await (await b.get(path)).text(), path).toMatch(/৭,৫৩১/);
  });

  it("রেজিস্ট্রেশন: ভুল ঘর, একই নম্বর দুবার, ফেরার ঠিকানা; লগআউট আর আবার লগইন", async () => {
    const b = new Browser();
    expect((await b.post("/register", { ...SHOP, phone: "123" })).status).toBe(422);
    expect((await b.post("/register", { ...SHOP, password: "123" })).status).toBe(422);
    expect((await b.post("/register", { ...SHOP, next: "//evil.com" })).headers.get("location")).toBe("/");
    expect((await new Browser().post("/register", { ...SHOP, phone: "+৮৮০১৮১১২২৩৩৪৪" })).status).toBe(422);
    expect((await b.post("/logout", {})).status).toBe(303);
    expect((await b.get("/account")).headers.get("location")).toContain("/login");
    expect((await b.post("/login", { phone: SHOP.phone, password: "vul-pass" })).status).toBe(422);
    expect((await b.post("/login", { phone: SHOP.phone, password: SHOP.password, next: "/product/sample-cotton-bra" })).headers.get("location")).toBe("/product/sample-cotton-bra");
    expect(await (await b.get("/account")).text()).toContain("মা ফ্যাশন");
  });

  it("সর্বনিম্ন পিস, দামের ধাপ, অনেক সাইজ-রং এক অর্ডারে; প্যানেলে দোকানের নাম", async () => {
    const b = await join();
    expect((await sheet(b, {})).status).toBe(422);
    const few = await sheet(b, { "কালো / 34": 6 });
    expect(few.status).toBe(422);
    expect(await few.text()).toContain("আর ৬ পিস");
    // ৪০ + ৩০ = ৭০ পিস → ৬০-এর ধাপ, ৳১১০ (বাংলা অঙ্কও চলে)
    expect((await sheet(b, { "কালো / 34": 40, "মেরুন / 36": "৩০" })).headers.get("location")).toBe("/cart");
    expect(await (await b.get("/cart")).text()).toContain("৳৭,৭০০");
    const r = await b.post("/order", CHECKOUT);
    expect(r.status).toBe(303);
    const o = (await lastOrder())!;
    expect(o.subtotal).toBe(7700);
    expect(o.buyer_id).toBeGreaterThan(0);
    const items = (await DB.prepare("SELECT variant_label l, qty, price FROM order_items WHERE order_id = ? ORDER BY l").bind(o.id).all<{ l: string; qty: number; price: number }>()).results;
    expect(items).toEqual([{ l: "কালো / 34", qty: 40, price: 110 }, { l: "মেরুন / 36", qty: 30, price: 110 }]);
    const panel = await (await admin.get(`/admin/orders/${o.id}`)).text();
    expect(panel).toContain("মা ফ্যাশন");
    expect(await (await b.get(r.headers.get("location")!)).text()).toContain(o.order_no);
    // কার্ট খালি, আবার চাপলে দ্বিতীয় অর্ডার হয় না; তবে একই দিনে আবার অর্ডার দেওয়া যায়
    expect((await b.post("/order", CHECKOUT)).headers.get("location")).toBe("/cart");
    expect(await countOrders()).toBe(1);
    expect((await b.post("/account/reorder", { order_id: o.id })).headers.get("location")).toBe("/cart");
    expect((await b.post("/order", CHECKOUT)).headers.get("location")).toContain("/thanks");
    expect(await countOrders()).toBe(2);
  });

  it("একজন আরেকজনের অর্ডার দেখতে বা আবার অর্ডার করতে পারে না", async () => {
    const a = await join();
    await sheet(a, { "কালো / 34": 12 });
    await a.post("/order", CHECKOUT);
    const o = (await lastOrder())!;
    const x = await join({ phone: "01911223344", shop_name: "অন্য দোকান" });
    expect((await x.get(`/thanks?o=${o.order_no}`)).headers.get("location")).toBe("/account");
    expect((await x.post("/account/reorder", { order_id: o.id })).headers.get("location")).toContain("r=none");
  });

  it("অর্ডারের মুহূর্তে নিয়ম আবার যাচাই: সর্বনিম্ন বাড়লে, স্টক কমলে, সাইজ বন্ধ হলে, ব্ল্যাকলিস্টে", async () => {
    const b = await join();
    await sheet(b, { "কালো / 34": 12, "কালো / 36": 12 });
    await DB.prepare("UPDATE wholesale_rules SET moq = 48 WHERE product_id = ?").bind(ids.pid).run();
    expect((await b.post("/order", CHECKOUT)).headers.get("location")).toBe("/cart");
    await DB.prepare("UPDATE wholesale_rules SET moq = 12 WHERE product_id = ?").bind(ids.pid).run();
    await DB.prepare("UPDATE products SET track_stock = 1, stock = 20 WHERE id = ?").bind(ids.pid).run();
    await DB.prepare("UPDATE product_variants SET stock = 10 WHERE id IN (?, ?)").bind(ids["কালো / 34"], ids["কালো / 36"]).run();
    expect(await (await b.get("/cart")).text()).toContain("স্টকে আছে ১০ পিস");
    expect((await b.post("/order", CHECKOUT)).headers.get("location")).toBe("/cart");
    await DB.prepare("UPDATE products SET track_stock = 0 WHERE id = ?").bind(ids.pid).run();
    await DB.prepare("INSERT INTO blacklist_entries (type, value, reason) VALUES ('phone', '01811223344', 'manual')").run();
    expect((await b.post("/order", CHECKOUT)).status).toBe(403);
    expect(await countOrders()).toBe(0);
  });

  it("অ্যাডমিন: দামের ধাপ যাচাই, দোকানদার বন্ধ, নতুন পাসওয়ার্ড", async () => {
    const b = await join();
    const rule = () => DB.prepare("SELECT moq, tiers_json FROM wholesale_rules WHERE product_id = ?").bind(ids.pid).first<{ moq: number; tiers_json: string }>();
    await admin.post(`/admin/wholesale/${ids.pid}`, { moq: 24, min0: 50, price0: 150 }); // মূল দামের চেয়ে বেশি
    expect((await rule())!.moq).toBe(12);
    await admin.post(`/admin/wholesale/${ids.pid}`, { moq: "২৪", min0: 100, price0: 95, min1: 50, price1: 105 });
    expect(await rule()).toMatchObject({ moq: 24, tiers_json: '[{"min":50,"price":105},{"min":100,"price":95}]' });
    const page = await (await admin.get("/admin/buyers")).text();
    expect(page).toContain("মা ফ্যাশন");
    const id = (await DB.prepare("SELECT id FROM buyers").first<{ id: number }>())!.id;
    await admin.post(`/admin/buyers/${id}/password`, {});
    const pass = /পাসওয়ার্ড: (\d{8})/.exec(await (await admin.get("/admin/buyers")).text())![1]!;
    expect((await b.get("/account")).status).toBe(303);
    expect((await b.post("/login", { phone: SHOP.phone, password: pass })).status).toBe(303);
    await admin.post(`/admin/buyers/${id}/status`, { status: "blocked" });
    expect((await b.get("/account")).status).toBe(303);
    expect((await b.post("/login", { phone: SHOP.phone, password: pass })).status).toBe(403);
  });

  it("র‍্যান্ডম রং: রং অপশন সরে সাইজে স্টক যোগ, সব জায়গায় লেখা, অর্ডারে থাকে; এক রং আর ভুল ঘর", async () => {
    await DB.prepare("UPDATE products SET track_stock = 1, stock = 60 WHERE id = ?").bind(ids.pid).run();
    await DB.prepare("UPDATE product_variants SET stock = 10 WHERE product_id = ?").bind(ids.pid).run();
    const save = (x: Record<string, string>) => admin.post(`/admin/wholesale/${ids.pid}`, { moq: 12, ...x });
    await save({ color_mode: "random", colors: "কালো, স্কিন, মেরুন" });
    const vs = (await DB.prepare("SELECT id, label, stock FROM product_variants WHERE product_id = ? ORDER BY sort_order").bind(ids.pid).all<{ id: number; label: string; stock: number }>()).results;
    expect(vs.map((v) => [v.label, v.stock])).toEqual([["34", 30], ["36", 30]]);
    const guest = await (await new Browser().get("/product/sample-cotton-bra")).text();
    expect(guest).toContain("রং র‍্যান্ডম");
    expect(guest).toContain("মেরুন");
    const b = await join();
    expect((await b.post("/sheet", { product_id: ids.pid!, [`q_${vs[0]!.id}`]: 12 })).status).toBe(303);
    for (const path of ["/cart", "/checkout"]) expect(await (await b.get(path)).text(), path).toContain("র‍্যান্ডম রং (কালো, স্কিন, মেরুন)");
    expect((await b.post("/order", CHECKOUT)).headers.get("location")).toContain("/thanks");
    const o = (await lastOrder())!;
    expect((await DB.prepare("SELECT variant_label l FROM order_items WHERE order_id = ?").bind(o.id).first<{ l: string }>())!.l).toBe("34 / র‍্যান্ডম রং");
    expect(await (await admin.get(`/admin/orders/${o.id}`)).text()).toContain("কটন ব্রা (নমুনা): কালো, স্কিন, মেরুন");
    // ভুল: এক রঙে দুই নাম, রং অপশন ছাড়া "বেছে নেবে"
    const mode = async () => (await DB.prepare("SELECT color_mode m FROM wholesale_rules WHERE product_id = ?").bind(ids.pid).first<{ m: string }>())!.m;
    await save({ color_mode: "single", colors: "কালো, লাল" });
    await save({ color_mode: "pick", colors: "" });
    expect(await mode()).toBe("random");
    await save({ color_mode: "single", colors: "কালো" });
    expect(await mode()).toBe("single");
    expect(await (await b.get("/product/sample-cotton-bra")).text()).not.toContain("র‍্যান্ডম");
  });

  it("সাইজ ছাড়া র‍্যান্ডম পণ্য (মাস্ক) শুধু মোট পিসে অর্ডার হয়", async () => {
    const m = (await DB.prepare("SELECT id FROM products WHERE slug = 'sample-cloth-mask'").first<{ id: number }>())!.id;
    const b = await join();
    await b.post("/sheet", { product_id: m, q_0: 50 });
    expect((await b.post("/order", CHECKOUT)).headers.get("location")).toContain("/thanks");
    expect((await DB.prepare("SELECT variant_label l, qty FROM order_items").first())).toEqual({ l: "র‍্যান্ডম রং", qty: 50 });
  });

  it("ব্যাকআপে দোকানদার আছে, পাসওয়ার্ড নেই", async () => {
    await join();
    const d = await shopStub().exportData(DEMO_SHOP_ID) as { tables: Record<string, Record<string, unknown>[]> };
    expect(d.tables.buyers![0]!.shop_name).toBe("মা ফ্যাশন");
    expect(JSON.stringify(d.tables.buyers)).not.toContain("pbkdf2");
    expect(d.tables.wholesale_rules!.length).toBe(6);
  });

  it("সাধারণ দোকানে পাইকারির কিছুই নেই", async () => {
    await env.PLATFORM_DB.prepare("DELETE FROM custom_projects").run();
    clearShopCache();
    const b = new Browser();
    for (const path of ["/register", "/login", "/account"]) expect((await b.get(path)).status, path).toBe(404);
    expect(await (await b.get("/product/sample-cotton-bra")).text()).toContain("৳১২০");
    expect((await admin.get("/admin/buyers")).status).toBe(404);
    expect(await (await admin.get("/admin")).text()).not.toContain("/admin/wholesale");
  });

  it("হিসাব: সাইজের বাড়তি দাম প্রতিটা ধাপে থাকে; রং যে অপশনেই থাকুক শিট রং ধরে ভাগ", () => {
    const tiers = [{ min: 60, price: 110 }];
    expect(unitPrice({ price: 120 }, { price: 130 }, tiers, 12)).toBe(130);
    expect(unitPrice({ price: 120 }, { price: 130 }, tiers, 60)).toBe(120);
    const v = (id: number, label: string) => ({ id, label, product_id: 1, price: null, active: 1, sort_order: id });
    const s = sheetBlocks([{ name: "সাইজ", values: ["32", "34"] }, { name: "রং", values: ["লাল"] }], [v(1, "32 / লাল"), v(2, "34 / লাল")]);
    expect(s).toHaveLength(1);
    expect(s[0]!.color).toBe("লাল");
    expect(s[0]!.cells.map((x) => x.size)).toEqual(["32", "34"]);
  });
});
