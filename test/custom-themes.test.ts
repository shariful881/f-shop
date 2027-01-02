import { env } from "cloudflare:test";
import { callWindow } from "../src/shop/custom-themes/guddi/theme";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, DB, DEMO_SHOP_ID, resetDb } from "./helpers";
import { clearShopCache } from "../src/platform/resolve";
import { hashPassword } from "../src/shop/lib/auth";
import { CUSTOM_META } from "../src/shop/custom-themes/meta";

const P = "https://ourdomain.com";
const TOKEN = "0123456789abcdef0123456789abcdef";

beforeEach(resetDb);
afterEach(async () => {
  await env.PLATFORM_DB.prepare("DELETE FROM custom_projects").run();
  clearShopCache();
});

async function project(key: string, status: string, shopId: string | null = DEMO_SHOP_ID, token = TOKEN) {
  await env.PLATFORM_DB.prepare("INSERT INTO custom_projects (key, client_name, shop_id, status, preview_token) VALUES (?, 'ক্লায়েন্ট', ?, ?, ?)").bind(key, shopId, status, token).run();
  clearShopCache();
}

async function superBrowser() {
  await env.PLATFORM_DB.prepare("INSERT OR REPLACE INTO super_admins (id, email, password_hash) VALUES (1, 'boss@test.com', ?)").bind(await hashPassword("bosspass123", 1000)).run();
  const sb = new Browser();
  await sb.fetch("/super/login", { method: "POST", base: P, body: new URLSearchParams({ email: "boss@test.com", password: "bosspass123" }) } as RequestInit);
  return sb;
}

/** প্রতিটা কাস্টম থিমে দোকানের মূল পেজগুলো খোলে কিনা — নতুন থিম বানালে নিজে থেকেই যাচাই হয় */
describe.each(Object.keys(CUSTOM_META))("কাস্টম থিম %s", (key) => {
  it("লাইভ হলে হোম, ক্যাটাগরি, পণ্য, কার্ট, চেকআউট ঠিকমতো খোলে", async () => {
    await project(key, "live");
    const b = new Browser();
    const home = await b.get("/");
    expect(home.status).toBe(200);
    const html = await home.text();
    expect(html).toContain(`ct-${CUSTOM_META[key]!.skin ?? key}`);
    if (CUSTOM_META[key]!.css) expect(html).toContain(`/custom-themes/${CUSTOM_META[key]!.skin ?? key}/style.css`);
    expect(html).not.toContain("ct-preview-bar");
    const prod = (await DB.prepare("SELECT slug, category_id FROM products WHERE is_active = 1 LIMIT 1").first<{ slug: string; category_id: number }>())!;
    // catalog থিমে পণ্যের পেজ সরাসরি /slug (/p আর /product সেখানে ৩০১)
    // পাইকারি থিমে (wholesale) কার্ট আর অর্ডারে লগইন লাগে — বিস্তারিত test/wholesale.test.ts
    const b2b = !!CUSTOM_META[key]!.wholesale;
    const prodPaths = b2b ? [`/product/${prod.slug}`] : CUSTOM_META[key]!.urls ? [`/products/${prod.slug}`] : CUSTOM_META[key]!.catalog ? [`/${prod.slug}`] : [`/product/${prod.slug}`, `/p/${prod.slug}`];
    const catPath = CUSTOM_META[key]!.urls ? (await b.get(`/c/${prod.category_id}`)).headers.get("location")! : `/c/${prod.category_id}`;
    for (const path of [catPath, ...prodPaths, "/search?q=a", ...(b2b ? ["/login", "/register"] : ["/cart"]), CUSTOM_META[key]!.urls ? "/order-tracking" : "/track"]) {
      const r = await b.get(path);
      expect(r.status, path).toBe(200);
      expect(await r.text(), path).toContain(`ct-${CUSTOM_META[key]!.skin ?? key}`);
    }
    // ল্যান্ডিং পেজ থেকে অর্ডার আগের মতোই চলে
    const ordered = await b.order();
    expect(ordered.status).toBeLessThan(400);
    if (b2b) expect(ordered.headers.get("location")).toContain("/login");
  });
});

describe("কাস্টম ডিজাইন", () => {
  it("নমুনা থিম: নিজের হোমপেজ আর ফুটার, শুরুর মান; দোকানদার নিজের থিম বাছতে দেখে না", async () => {
    await project("namuna", "live");
    const html = await (await new Browser().get("/")).text();
    expect(html).toContain("nm-hero");
    expect(html).toContain("nm-band");
    expect(html).toContain('class="theme-pro ct-site ct-namuna"');
    const a = await adminBrowser();
    const app = await (await a.get("/admin/settings/appearance")).text();
    expect(app).toContain("আপনার জন্য বানানো ডিজাইন");
    expect(app).not.toContain('name="theme" value="pro"');
    // সেটিংসে কখনো সেভ হয় না
    expect(await DB.prepare("SELECT 1 FROM settings WHERE key LIKE '\\_c%' ESCAPE '\\'").first()).toBeNull();
  });

  it("লাইভ না হলে আগের ডিজাইন; প্রিভিউ লিংক শুধু যে খোলে তার জন্য, ?__ct=off দিলে বন্ধ", async () => {
    await project("namuna", "review");
    expect(await (await new Browser().get("/")).text()).not.toContain("ct-namuna");

    const b = new Browser();
    const first = await b.get(`/?__ct=${TOKEN}`);
    expect(first.headers.get("cache-control")).toContain("no-store");
    expect(first.headers.get("x-robots-tag")).toContain("noindex");
    const html = await first.text();
    expect(html).toContain("ct-namuna");
    expect(html).toContain("ct-preview-bar");
    // কুকিতে মনে থাকে
    expect(await (await b.get("/cart")).text()).toContain("ct-namuna");
    // অন্য ক্রেতা দেখে না
    expect(await (await new Browser().get("/cart")).text()).not.toContain("ct-namuna");
    // ভুল টোকেন
    expect(await (await new Browser().get("/?__ct=ffffffffffffffffffffffffffffffff")).text()).not.toContain("ct-namuna");
    // বন্ধ
    await b.get("/?__ct=off");
    expect(await (await b.get("/")).text()).not.toContain("ct-namuna");
  });

  it("অন্য দোকানের প্রজেক্টের টোকেন এই দোকানে কাজ করে না; কোডে না থাকা key-তে মূল থিম", async () => {
    await env.PLATFORM_DB.prepare("INSERT OR IGNORE INTO shops (id, slug, name) VALUES ('other-shop', 'othershop', 'অন্য')").run();
    await project("namuna", "review", "other-shop");
    expect(await (await new Browser().get(`/?__ct=${TOKEN}`)).text()).not.toContain("ct-namuna");
    await env.PLATFORM_DB.prepare("DELETE FROM custom_projects").run();
    await project("no-such-theme", "live");
    const r = await new Browser().get("/");
    expect(r.status).toBe(200);
    expect(await r.text()).not.toContain("ct-no-such-theme");
  });

  it("সুপার অ্যাডমিন: প্রজেক্ট খোলা, দোকান বসানো, লাইভ (কোড ছাড়া নয়), এক দোকানে একটাই লাইভ", async () => {
    const sb = await superBrowser();
    const slug = (await env.PLATFORM_DB.prepare("SELECT slug FROM shops WHERE id = ?").bind(DEMO_SHOP_ID).first<{ slug: string }>())!.slug;
    const post = (path: string, data: Record<string, string>) => sb.fetch(path, { method: "POST", base: P, body: new URLSearchParams(data) } as RequestInit);

    expect((await post("/super/custom-designs", { key: "Bad Key", client_name: "x" })).status).toBe(303);
    expect(await env.PLATFORM_DB.prepare("SELECT COUNT(*) n FROM custom_projects").first("n")).toBe(0);

    await post("/super/custom-designs", { key: "namuna", client_name: "রহিম", shop_slug: slug, price: "20000", paid: "10000" });
    await post("/super/custom-designs", { key: "notyet", client_name: "করিম", shop_slug: slug });
    const rows = (await env.PLATFORM_DB.prepare("SELECT id, key, status, shop_id, price, paid FROM custom_projects ORDER BY id").all<any>()).results;
    expect(rows.map((r) => [r.key, r.status, r.shop_id, r.price, r.paid])).toEqual([["namuna", "design", DEMO_SHOP_ID, 20000, 10000], ["notyet", "design", DEMO_SHOP_ID, 0, 0]]);

    const list = await (await sb.fetch("/super/custom-designs", { base: P } as RequestInit)).text();
    expect(list).toContain("কাস্টম ডিজাইন");
    expect(list).toContain("৳১০,০০০");
    const detail = await (await sb.fetch(`/super/custom-designs/${rows[0].id}`, { base: P } as RequestInit)).text();
    expect(detail).toMatch(/__ct=[a-f0-9]{32}/);

    // কোড নেই — লাইভ হয় না
    await post(`/super/custom-designs/${rows[1].id}`, { client_name: "করিম", shop_slug: slug, status: "live" });
    expect(await env.PLATFORM_DB.prepare("SELECT status FROM custom_projects WHERE id = ?").bind(rows[1].id).first("status")).toBe("design");

    await post(`/super/custom-designs/${rows[0].id}`, { client_name: "রহিম", shop_slug: slug, status: "live", price: "20000", paid: "20000" });
    expect(await (await new Browser().get("/")).text()).toContain("ct-namuna");

    // নতুন প্রিভিউ টোকেন
    const before = await env.PLATFORM_DB.prepare("SELECT preview_token FROM custom_projects WHERE id = ?").bind(rows[0].id).first("preview_token");
    await post(`/super/custom-designs/${rows[0].id}/token`, {});
    expect(await env.PLATFORM_DB.prepare("SELECT preview_token FROM custom_projects WHERE id = ?").bind(rows[0].id).first("preview_token")).not.toBe(before);

    // বন্ধ → মূল থিম
    await post(`/super/custom-designs/${rows[0].id}`, { client_name: "রহিম", shop_slug: slug, status: "paused" });
    expect(await (await new Browser().get("/")).text()).not.toContain("ct-namuna");
  });
});

describe("এক পণ্যের সাইট (semiz)", () => {
  async function semizProduct() {
    // প্রথম পণ্যটায় সাইজ × রং ভ্যারিয়েন্ট — বাকি পণ্য বন্ধ
    await DB.prepare("UPDATE products SET is_active = 0 WHERE id != 1").run();
    await DB.prepare("DELETE FROM product_variants WHERE product_id = 1").run();
    let i = 0;
    for (const sz of ["M", "L", "XL"]) for (const col of ["কালো", "স্কিন"]) {
      await DB.prepare("INSERT INTO product_variants (product_id, label, price, active, sort_order) VALUES (1, ?, NULL, ?, ?)").bind(`${sz} / ${col}`, sz === "XL" && col === "স্কিন" ? 0 : 1, i++).run();
    }
  }

  it("হোমে সব পণ্যের কার্ড; পণ্যের নিজের পেজে সাইজ চার্ট আর অর্ডার ফর্ম; সাইজ-রং আলাদা সারিতে", async () => {
    await semizProduct();
    await project("semiz", "live");
    const slug = (await DB.prepare("SELECT slug FROM products WHERE id = 1").first<{ slug: string }>())!.slug;
    const home = await (await new Browser().get("/")).text();
    expect(home).toContain('id="products"');
    expect(home).toContain(`href="/${slug}"`);
    expect(home).not.toContain('id="order-form"');
    // পারমালিংক সরাসরি /slug; /p/slug আর /product/slug সেখানে ৩০১
    for (const old of [`/p/${slug}?utm=fb`, `/product/${slug}?utm=fb`]) {
      const r = await new Browser().get(old);
      expect(r.status).toBe(301);
      expect(r.headers.get("location")).toBe(`/${slug}?utm=fb`);
    }
    // ঠিকানা মেলে না এমন এক শব্দের পথ → ৪০৪
    expect((await new Browser().get("/no-such-thing")).status).toBe(404);
    const html = await (await new Browser().get(`/${slug}`)).text();
    expect(html).toContain('class="theme-pro ct-site ct-semiz"');
    expect(html).toContain('id="order-form"');
    expect(html).toContain('name="product_id" value="1"');
    expect(html).toContain("sz-size");
    expect(html).toContain('data-k="size" data-v="XL"');
    expect(html).toContain('data-k="color" data-v="স্কিন"');
    expect(html).not.toContain("sz-hero-img"); // পুরো দোকানের হোম নয়
  });

  it("হোম থেকে অর্ডার হয়; ভুল হলে একই ডিজাইনে ফর্ম আবার আসে", async () => {
    await semizProduct();
    await project("semiz", "live");
    const b = new Browser();
    const bad = await b.order({ phone: "123" });
    expect(bad.status).toBe(422);
    expect(await bad.text()).toContain("ct-semiz");
    const v = (await DB.prepare("SELECT id FROM product_variants WHERE product_id = 1 AND label = 'L / কালো'").first<{ id: number }>())!;
    const ok = await b.order({ variant_id: v.id });
    expect(ok.status).toBeLessThan(400);
    const item = await DB.prepare("SELECT variant_label FROM order_items ORDER BY id DESC LIMIT 1").first<{ variant_label: string }>();
    expect(item?.variant_label).toBe("L / কালো");
  });

  it("চালু পণ্য না থাকলে সাধারণ হোম; থিম বন্ধ হলে আগের মতো", async () => {
    await DB.prepare("UPDATE products SET is_active = 0").run();
    await project("semiz", "live");
    const r = await new Browser().get("/");
    expect(r.status).toBe(200);
    expect(await r.text()).not.toContain('id="order-form"');
  });
});

describe("প্রজেক্টের নিজের দোকান (সাবডোমেইন + প্যানেল)", () => {
  afterEach(async () => {
    await env.PLATFORM_DB.prepare("DELETE FROM shops WHERE slug IN ('joysemiz', 'semiz', 'later-shop')").run();
    clearShopCache();
  });

  it("প্রজেক্ট খোলার সাথে দোকান তৈরি, ডিজাইন চালু, মালিক প্যানেলে লগইন করতে পারে", async () => {
    const sb = await superBrowser();
    const r = await sb.fetch("/super/custom-designs", { method: "POST", base: P, body: new URLSearchParams({
      key: "semiz", client_name: "জয় সেমিজ", client_phone: "01811111111", new_shop: "1", new_slug: "joysemiz", new_email: "joy@client.test",
    }) } as RequestInit);
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain("প্রজেক্টের দোকান তৈরি হয়েছে");
    expect(html).toContain("joysemiz.ourdomain.com");
    const pw = /class="pw-big">([^<]+)</.exec(html)![1]!;
    expect(r.headers.get("cache-control")).toContain("no-store");

    const shop = await env.PLATFORM_DB.prepare("SELECT id, name, owner_email, plan, email_verified, status, trial_orders_left FROM shops WHERE slug = 'joysemiz'").first<any>();
    expect(shop).toMatchObject({ name: "জয় সেমিজ", owner_email: "joy@client.test", plan: "grow", email_verified: 1, status: "active", trial_orders_left: 0 });
    expect(await env.PLATFORM_DB.prepare("SELECT managed FROM shops WHERE id = ?").bind(shop.id).first("managed")).toBe(1);
    const proj = await env.PLATFORM_DB.prepare("SELECT status, shop_id FROM custom_projects WHERE key = 'semiz'").first<any>();
    expect(proj).toEqual({ status: "live", shop_id: shop.id });

    // সাবডোমেইনে ডিজাইন চালু, আর অ্যাডমিন প্যানেলে লগইন
    const b = new Browser();
    const home = await b.fetch("/", { base: "https://joysemiz.ourdomain.com" } as RequestInit);
    expect(home.status).toBe(200);
    expect(await home.text()).toContain("ct-semiz");
    const login = await b.fetch("/admin/login", { method: "POST", base: "https://joysemiz.ourdomain.com", body: new URLSearchParams({ email: "joy@client.test", password: pw }) } as RequestInit);
    expect(login.status).toBe(303);
    const panel = await b.fetch("/admin", { base: "https://joysemiz.ourdomain.com" } as RequestInit);
    expect(panel.status).toBe(200);

    // প্রজেক্টের পাতায় দোকানের কার্ড
    const id = (await env.PLATFORM_DB.prepare("SELECT id FROM custom_projects WHERE key = 'semiz'").first<{ id: number }>())!.id;
    const detail = await (await sb.fetch(`/super/custom-designs/${id}`, { base: P } as RequestInit)).text();
    expect(detail).toContain("পাসওয়ার্ড ছাড়া প্যানেলে ঢুকুন");
  });

  it("নেওয়া ঠিকানা আটকায়; প্রজেক্ট পরে দোকান বানাতে পারে (কোড না থাকলে ডিজাইন চালু হয় না)", async () => {
    const sb = await superBrowser();
    const post = (path: string, data: Record<string, string>) => sb.fetch(path, { method: "POST", base: P, body: new URLSearchParams(data) } as RequestInit);
    const taken = (await env.PLATFORM_DB.prepare("SELECT slug FROM shops WHERE id = ?").bind(DEMO_SHOP_ID).first<{ slug: string }>())!.slug;
    expect((await post("/super/custom-designs", { key: "notyet", client_name: "করিম", new_shop: "1", new_slug: taken })).status).toBe(303);
    expect(await env.PLATFORM_DB.prepare("SELECT COUNT(*) n FROM custom_projects").first("n")).toBe(0);

    await post("/super/custom-designs", { key: "notyet", client_name: "করিম" });
    const id = (await env.PLATFORM_DB.prepare("SELECT id FROM custom_projects WHERE key = 'notyet'").first<{ id: number }>())!.id;
    const r = await post(`/super/custom-designs/${id}/shop`, { new_slug: "later-shop" });
    expect(r.status).toBe(200);
    expect(await r.text()).toContain("later-shop@client.ourdomain.com");
    const proj = await env.PLATFORM_DB.prepare("SELECT status, shop_id FROM custom_projects WHERE id = ?").bind(id).first<any>();
    expect(proj.status).toBe("design");
    expect(proj.shop_id).toBeTruthy();
  });
});

describe("semiz: দুই রকম কম্বো আর শুধু সাইজ", () => {
  it("দুটো পণ্য থাকলে বাছার কার্ড; শুধু সাইজের ভ্যারিয়েন্টে আইকনসহ সাইজ বোতাম; অর্ডার হয়", async () => {
    await DB.prepare("UPDATE products SET is_active = 0 WHERE id > 2").run();
    await DB.prepare("UPDATE products SET is_active = 1, sort_order = id WHERE id IN (1, 2)").run();
    await DB.prepare("DELETE FROM product_variants WHERE product_id IN (1, 2)").run();
    for (const pid of [1, 2]) for (const [i, sz] of ["M", "L", "XL"].entries())
      await DB.prepare("INSERT INTO product_variants (product_id, label, price, active, sort_order) VALUES (?, ?, NULL, 1, ?)").bind(pid, sz, i).run();
    await project("semiz", "live");
    const b = new Browser();
    const home = await (await b.get("/")).text();
    expect((home.match(/class="sz-pcard"/g) || []).length).toBe(2);
    const p1 = (await DB.prepare("SELECT slug FROM products WHERE id = 1").first<{ slug: string }>())!.slug;
    const html = await (await b.get(`/${p1}`)).text();
    // এক পেজে একটাই পণ্য — অন্য প্যাকেজের কার্ড নেই
    expect(html).not.toContain("sz-choice");
    expect((html.match(/name="product_id"/g) || []).length).toBe(1);
    expect(html).toContain('data-dims="1"');
    expect(html).toContain("sz-size-ic");
    expect(html).not.toContain('data-k="color"');
    const p2 = (await DB.prepare("SELECT slug FROM products WHERE id = 2").first<{ slug: string }>())!.slug;
    const other = await (await b.get(`/${p2}`)).text();
    expect(other).toContain('name="product_id" value="2"');
    const v = (await DB.prepare("SELECT id FROM product_variants WHERE product_id = 1 AND label = 'XL'").first<{ id: number }>())!.id;
    const ok = await b.order({ variant_id: v });
    expect(ok.status).toBeLessThan(400);
    expect(await DB.prepare("SELECT variant_label FROM order_items ORDER BY id DESC LIMIT 1").first("variant_label")).toBe("XL");
  });
});


describe("কাস্টম সার্ভিস (ট্রায়াল/বিল ছাড়া, মেয়াদ বা আনলিমিটেড)", () => {
  afterEach(async () => {
    await env.PLATFORM_DB.prepare("DELETE FROM shops WHERE slug = 'tt-shop'").run();
    await env.PLATFORM_DB.prepare("UPDATE shops SET managed = 0, managed_until = NULL, status = 'trial', trial_ends_at = datetime('now', '+10 days'), trial_orders_left = 20 WHERE id = ?").bind(DEMO_SHOP_ID).run();
    clearShopCache();
  });
  const day = (n: number) => new Date(Date.now() + 6 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
  const setManaged = async (until: string | null) => {
    await env.PLATFORM_DB.prepare("UPDATE shops SET managed = 1, managed_until = ?, status = 'active', plan = 'grow', trial_ends_at = NULL WHERE id = ?").bind(until, DEMO_SHOP_ID).run();
    clearShopCache();
  };

  it("প্রজেক্টের পাতা থেকে মেয়াদ সেভ; খালি দিলে আনলিমিটেড", async () => {
    const sb = await superBrowser();
    const post = (path: string, data: Record<string, string>) => sb.fetch(path, { method: "POST", base: P, body: new URLSearchParams(data) } as RequestInit);
    await post("/super/custom-designs", { key: "semiz", client_name: "জয়", new_shop: "1", new_slug: "tt-shop" });
    const shopId = (await env.PLATFORM_DB.prepare("SELECT id FROM shops WHERE slug = 'tt-shop'").first<{ id: string }>())!.id;
    const pid = (await env.PLATFORM_DB.prepare("SELECT id FROM custom_projects WHERE key = 'semiz'").first<{ id: number }>())!.id;
    const page = await (await sb.fetch(`/super/custom-designs/${pid}`, { base: P } as RequestInit)).text();
    expect(page).toContain("কাস্টম সার্ভিস চালু");
    expect(page).toContain("আনলিমিটেড");
    await post(`/super/custom-designs/${pid}/managed`, { managed: "1", managed_until: "2027-12-31" });
    expect(await env.PLATFORM_DB.prepare("SELECT managed_until FROM shops WHERE id = ?").bind(shopId).first("managed_until")).toBe("2027-12-31");
    await post(`/super/custom-designs/${pid}/managed`, { managed: "1", managed_until: "" });
    expect(await env.PLATFORM_DB.prepare("SELECT managed_until FROM shops WHERE id = ?").bind(shopId).first("managed_until")).toBeNull();
  });

  it("প্যানেলে ট্রায়ালের নোটিশ নেই, বিলিংয়ের জায়গায় সার্ভিসের মেয়াদ; অর্ডার চলে", async () => {
    await env.PLATFORM_DB.prepare("INSERT INTO announcements (title, body, level, active) VALUES ('নতুন দাম ঘোষণা', 'ছোট দোকান', 'info', 1)").run();
    await setManaged(null);
    const a = await adminBrowser();
    const dash = await (await a.fetch("/admin")).text();
    expect(dash).not.toContain("ফ্রি ট্রায়াল চলছে");
    expect(dash).not.toContain("সার্ভিসের মেয়াদ শেষ");
    expect(dash).not.toContain("নতুন দাম ঘোষণা");
    await env.PLATFORM_DB.prepare("DELETE FROM announcements WHERE title = 'নতুন দাম ঘোষণা'").run();
    const bill = await (await a.fetch("/admin/billing")).text();
    expect(bill).toContain("কাস্টম ডেভেলপমেন্ট সার্ভিস");
    expect(bill).toContain("আনলিমিটেড");
    expect(bill).not.toContain("রিচার্জ করুন");
    expect((await new Browser().order()).status).toBe(303);
  });

  it("মেয়াদের ১৫ দিন আগে মনে করায়; মেয়াদ শেষে অর্ডার বন্ধ", async () => {
    await setManaged(day(5));
    const a = await adminBrowser();
    expect(await (await a.fetch("/admin")).text()).toContain("আর ৫ দিন");
    await setManaged(day(40));
    expect(await (await a.fetch("/admin")).text()).not.toContain("নবায়নের জন্য");
    await setManaged(day(-1));
    expect(await (await a.fetch("/admin")).text()).toContain("তারিখে শেষ হয়েছে");
    const r = await new Browser().order();
    expect(r.status).not.toBe(303);
  });
});

describe("semiz: পণ্যের পেজে প্রথমে ছবি, তারপর অর্ডার ফর্ম", () => {
  it("তথ্যের অংশ, সাইজ চার্ট, দৃশ্যমান শিরোনাম নেই; লুকানো h1 আছে", async () => {
    await DB.prepare("UPDATE products SET details_html = '<h2>তথ্য</h2><ul><li>প্যাকে: ৩ পিস</li></ul>' WHERE id = 1").run();
    await project("semiz", "live");
    const slug = (await DB.prepare("SELECT slug FROM products WHERE id = 1").first<{ slug: string }>())!.slug;
    const page = await (await new Browser().get(`/${slug}`)).text();
    expect(page).toContain("sz-imgfirst");
    expect(page).toContain('<h1 class="sr-only">');
    expect(page).toContain('id="order-form"');
    for (const x of ["sz-size", "sz-hero-text", "sz-feats", "sz-steps"]) expect(page, x).not.toContain(`class="${x}`);
    // ছবি → বিবরণের কার্ড → অর্ডার ফর্ম
    expect(page).toContain('<dl class="sz-spec"><div><dt>প্যাকে</dt><dd>৩ পিস</dd></div>');
    expect(page.indexOf("sz-imgfirst")).toBeLessThan(page.indexOf("sz-dcard"));
    expect(page.indexOf("sz-dcard")).toBeLessThan(page.indexOf('id="order"'));
  });
});

describe("semiz: 'অর্ডার করা খুব সহজ' অংশ নেই", () => {
  it("হোম আর পণ্যের পেজে ধাপের অংশ দেখায় না", async () => {
    await project("semiz", "live");
    const slug = (await DB.prepare("SELECT slug FROM products WHERE is_active = 1 ORDER BY id LIMIT 1").first<{ slug: string }>())!.slug;
    for (const path of ["/", `/${slug}`]) {
      const html = await (await new Browser().get(path)).text();
      expect(html, path).not.toContain("অর্ডার করা খুব সহজ");
      expect(html, path).not.toContain("sz-steps");
    }
  });
});

describe("semiz: নতুন সাইজ চার্ট", () => {
  it("M ৩০–৩৪, L ৩৬–৪০, XL ৪২–৪৪", async () => {
    await project("semiz", "live");
    const html = await (await new Browser().get("/")).text();
    for (const x of ["৩০ – ৩৪", "৩৬ – ৪০", "৪২ – ৪৪"]) expect(html).toContain(x);
  });
});

describe("semiz: তথ্যসহ হোম পেজ", () => {
  it("রং-দিক দেখা, কাছ থেকে ছবি, কাদের জন্য, ডেলিভারি চার্জ, শেষ ডাক; জালির কথা নেই", async () => {
    await project("semiz", "live");
    const html = await (await new Browser().get("/")).text();
    expect(html).toContain("data-sz-view");
    for (const c of ["red", "black", "pink", "nude", "mustard"]) expect(html).toContain(`data-c="${c}"`);
    for (const d of ["f", "s", "b"]) expect(html).toContain(`data-d="${d}"`);
    expect(html).toContain("/custom-themes/semiz/img/red-f.webp?v=");
    expect((html.match(/class="sz-close-card"/g) || []).length).toBe(5);
    expect(html).toContain("পেছনে কোনো হুক নেই");
    expect(html).toContain("কাদের জন্য সেমিজ");
    expect(html).toContain("ডেলিভারি ও পেমেন্ট");
    expect(html).toContain("sz-endcta");
    expect(html).not.toContain("জালি");
    // ক্রম: প্যাকেজ → রং → কাছ থেকে → … → প্রশ্নোত্তর → শেষ ডাক
    const at = (k: string) => html.indexOf(k);
    expect(at('id="products"')).toBeLessThan(at("data-sz-view"));
    expect(at("data-sz-view")).toBeLessThan(at("sz-close-card"));
    expect(at("sz-faq")).toBeLessThan(at("sz-endcta"));
  });
});

describe("semiz: স্ক্রলে ভেসে ওঠা", () => {
  it("হোম আর পণ্যের পেজে স্ক্রিপ্ট আছে; HTML-এ আগে থেকে লুকানো কিছু নেই (JS ছাড়াও সব দেখা যায়)", async () => {
    await project("semiz", "live");
    const slug = (await DB.prepare("SELECT slug FROM products WHERE is_active = 1 ORDER BY id LIMIT 1").first<{ slug: string }>())!.slug;
    for (const path of ["/", `/${slug}`]) {
      const html = await (await new Browser().get(path)).text();
      expect(html, path).toContain('classList.add("sz-rv")');
      expect(html, path).not.toContain('class="sz-rv');
    }
  });
});

describe("semiz: পণ্যের পেজে কাছ থেকে দেখুন", () => {
  it("বিবরণের কার্ডের পরে, অর্ডার ফর্মের আগে ৫টা নম্বরসহ কার্ড", async () => {
    await DB.prepare("UPDATE products SET details_html = '<h2>কাদের জন্য</h2><ul><li>সবার</li></ul>' WHERE id = 1").run();
    await project("semiz", "live");
    const slug = (await DB.prepare("SELECT slug FROM products WHERE id = 1").first<{ slug: string }>())!.slug;
    const page = await (await new Browser().get(`/${slug}`)).text();
    expect((page.match(/class="sz-cs-card"/g) || []).length).toBe(5);
    expect(page).toContain(">০১<");
    expect(page).toContain("/custom-themes/semiz/img/d-back.webp?v=");
    expect(page.indexOf("sz-dcard")).toBeLessThan(page.indexOf("sz-cs-card"));
    expect(page.indexOf("sz-cs-card")).toBeLessThan(page.indexOf('id="order"'));
  });
});

describe("semiz: ধন্যবাদ পেজ", () => {
  it("অর্ডারের বিবরণ, পণ্যের ছবি, কল করার সময় (সকাল ১০টা – রাত ৮টা), এরপর যা হবে", async () => {
    await project("semiz", "live");
    const b = new Browser();
    const res = await b.post("/order", { source: "landing", product_id: "2", name: "রহিমা খাতুন", phone: "01812345678", address: "মিরপুর ১০, ঢাকা", area: "inside" });
    expect(res.status).toBe(303);
    const html = await (await b.get("/thanks")).text();
    expect(html).toContain("sz-ty");
    expect(html).toContain("ধন্যবাদ, রহিমা!");
    expect(html).toContain("অর্ডারের বিবরণ");
    expect(html).toContain("আমাদের সরাসরি কল করুন");
    expect(html).toContain("আমরা কল করে অর্ডার কনফার্ম করব");
    expect(html).toContain("এরপর যা হবে");
    expect(html).toContain("মিরপুর ১০, ঢাকা");
    expect(html).toMatch(/class="sz-ty-items"><li><img src="[^"]+"/);
    // কল করার অংশ নামের ঠিক নিচে, বিবরণের আগে; কল আর WhatsApp বোতাম, WhatsApp-এ নাম আর অর্ডার নং আগে থেকে লেখা
    expect(html.indexOf("sz-ty-call")).toBeLessThan(html.indexOf("অর্ডারের বিবরণ"));
    expect(html).toContain('class="sz-ty-btn sz-ty-tel"');
    const wa = html.match(/href="(https:\/\/wa\.me\/88\d+\?text=[^"]+)"/);
    expect(wa).not.toBeNull();
    const text = decodeURIComponent(wa![1].split("?text=")[1].replace(/&amp;/g, "&"));
    expect(text).toContain("রহিমা খাতুন");
    expect(text).toMatch(/অর্ডার নং: #/);
    expect(text).toContain("মিরপুর ১০, ঢাকা");
    expect(text).toContain("অর্ডারটি কনফার্ম করে পণ্যটি পাঠিয়ে দিন।");
  });
});

describe("কাস্টম ডিজাইনের সাইটে SellxBD-এর প্রচারের বার্তা নেই", () => {
  it("কাস্টম থিমে body-তে ct-site (CSS বার্তা লুকায়), সাধারণ দোকানে নেই; ব্যাজ দুই জায়গাতেই", async () => {
    const plain = await (await new Browser().get("/")).text();
    expect(plain).not.toContain("ct-site");
    expect(plain).toContain("mb-badge");
    await project("semiz", "live");
    const html = await (await new Browser().get("/")).text();
    expect(html).toContain('class="theme-pro ct-site ct-semiz"');
    expect(html).toContain("mb-badge");
  });
});

describe("semiz: দ্রুত লোড", () => {
  it("কাস্টম দোকানে Pixel পরে লোড (ইভেন্টের সারি আগেই), ধন্যবাদ পেজে সাথে সাথে; device.js defer; sitemap-এ /slug", async () => {
    await DB.prepare("UPDATE settings SET value='1234567890' WHERE key='fb_pixel_id'").run();
    await project("semiz", "live");
    const b = new Browser();
    const home = await (await b.get("/")).text();
    expect(home).toContain("fbevents.js");
    expect(home).toMatch(/if\(1\)\{var ev=\['scroll'/);
    expect(home).toContain("fbq('init'");
    expect(home).toContain('device.js?v=');
    expect(home).toMatch(/device\.js\?v=\d+" defer/);
    await b.post("/order", { source: "landing", product_id: "2", name: "রহিমা", phone: "01812345678", address: "মিরপুর ১০, ঢাকা", area: "inside" });
    const thanks = await (await b.get("/thanks")).text();
    expect(thanks).toMatch(/if\(0\)\{var ev=/);
    const sm = await (await b.get("/sitemap.xml")).text();
    const slug = (await DB.prepare("SELECT slug FROM products WHERE id = 2").first<{ slug: string }>())!.slug;
    expect(sm).toContain(`/${slug}</loc>`);
    expect(sm).not.toContain("/p/");
  });
});

describe("semiz: ৪ পিস লেস ব্রার পেজে নিজের তথ্য", () => {
  it("slug semiz-4-piece-combo-offer হলে লেসের কাছ থেকে দেখুন আর প্রশ্নোত্তর; 'হুক নেই' নয়; অন্য পণ্যে সেমিজের", async () => {
    await project("semiz", "live");
    await DB.prepare("UPDATE products SET slug = 'semiz-4-piece-combo-offer', is_active = 1 WHERE id = 1").run();
    const lace = await (await new Browser().get("/semiz-4-piece-combo-offer")).text();
    expect(lace).toContain("পেছনে ৩ ধাপের হুক");
    expect(lace).toContain("/custom-themes/semiz/img/lc-hook.webp");
    expect(lace).toContain("প্যাকেটে কোন কোন রং থাকে?");
    expect(lace).not.toContain("পেছনে কোনো হুক নেই");
    expect(lace).not.toContain("নরম গেঞ্জি কাপড়, তার বা প্যাড নেই");
    const slug2 = (await DB.prepare("SELECT slug FROM products WHERE id = 2").first<{ slug: string }>())!.slug;
    const semiz = await (await new Browser().get(`/${slug2}`)).text();
    expect(semiz).toContain("পেছনে কোনো হুক নেই");
    expect(semiz).not.toContain("lc-hook.webp");
  });
});

describe("semiz: পণ্যের ছবির স্লাইডার", () => {
  it("একাধিক ছবিতে দুই পাশে তীর আর নিজে স্লাইডের স্ক্রিপ্ট; এক ছবিতে তীর নেই", async () => {
    await project("semiz", "live");
    await DB.prepare(`UPDATE products SET image = 'p/a.jpg', gallery_json = '["p/b.jpg","p/c.jpg"]' WHERE id = 1`).run();
    const slug1 = (await DB.prepare("SELECT slug FROM products WHERE id = 1").first<{ slug: string }>())!.slug;
    const many = await (await new Browser().get(`/${slug1}`)).text();
    expect(many).toContain('class="sz-stage"');
    expect(many).toContain(`class="sz-arrow sz-prev"`);
    expect(many).toContain("data-sz-next");
    expect(many).toContain("setInterval(");
    await DB.prepare("UPDATE products SET image = 'p/a.jpg', gallery_json = '[]' WHERE id = 2").run();
    const slug2 = (await DB.prepare("SELECT slug FROM products WHERE id = 2").first<{ slug: string }>())!.slug;
    const one = await (await new Browser().get(`/${slug2}`)).text();
    expect(one).not.toContain(`class="sz-arrow sz-prev"`);
  });
});

describe("গুড্ডি (এক পণ্য, featured)", () => {
  async function guddi(labels: string[]) {
    await DB.prepare("UPDATE products SET slug = 'indian-guddi-bra-4-piece-combo', name = 'ইন্ডিয়ান গুড্ডি ব্রা, ৪ পিস কম্বো', price = 999, sort_order = 99 WHERE id = 2").run();
    await DB.prepare("DELETE FROM product_variants WHERE product_id = 2").run();
    for (const [i, l] of labels.entries()) await DB.prepare("INSERT INTO product_variants (product_id, label, price, active, sort_order) VALUES (2, ?, NULL, 1, ?)").bind(l, i).run();
  }

  it("হোমে শুধু গুড্ডি, যদিও অন্য পণ্য আগে সাজানো; সাইজ আর রঙের সেট দুই সারিতে", async () => {
    await guddi(["34 / কালো, স্কিন", "36 / কালো, স্কিন", "36 / মেরুন, গোলাপি"]);
    await project("guddi", "live");
    const html = await (await new Browser().get("/")).text();
    expect(html).toContain('name="product_id" value="2"');
    expect(html).toContain("৪ পিস একসাথে");
    expect(html).toContain('class="area-card"');
    for (const k of ["black", "red", "maroon", "golden"]) expect(html).toContain(`/custom-themes/guddi/img/${k}.mp4`);
    expect(html).toContain('data-k="size" data-v="36"');
    expect(html).toContain('data-k="set" data-v="মেরুন, গোলাপি"');
    expect(html).not.toContain("কাঠের ওয়াল শেলফ");
  });

  it("ইনারমহল: একই চেহারা, নিজের key", async () => {
    await guddi(["34", "36"]);
    await project("innermohol", "live");
    const html = await (await new Browser().get("/p/indian-guddi-bra-4-piece-combo")).text();
    expect(html).toContain("ct-site ct-guddi");
    expect(html).toContain("/custom-themes/guddi/style.css");
    expect(html).toContain('data-k="size" data-v="36"');
    expect(html).toContain("gd-hero");
    expect(html).toContain("/custom-themes/innermohol/logo.svg");
    expect(html).toContain('rel="icon" href="/custom-themes/innermohol/icon.png"');
  });

  it("এলাকা আগে থেকে বাছা না থাকলে হিসাবে \"এলাকা বাছুন\", না বাছলে অর্ডার হয় না", async () => {
    await guddi(["34", "36"]);
    await project("innermohol", "live");
    await DB.prepare("INSERT INTO settings (key, value) VALUES ('default_area', 'none') ON CONFLICT(key) DO UPDATE SET value = 'none'").run();
    const b = new Browser();
    const html = await (await b.get("/p/indian-guddi-bra-4-piece-combo")).text();
    expect(html).toContain(">এলাকা বাছুন</span>");
    expect(html).not.toMatch(/name="area" value="inside" checked/);
    const v = (await DB.prepare("SELECT id FROM product_variants WHERE product_id = 2 LIMIT 1").first<{ id: number }>())!;
    const bad = await b.order({ product_id: 2, variant_id: v.id, area: "" });
    expect(bad.status).toBe(422);
    expect(await bad.text()).toContain("ডেলিভারি এলাকা বাছাই করুন");
  });

  it("ল্যান্ডিং লিংকে কাছ থেকে দেখুন-এর পরে অর্ডার ফর্ম, তার নিচে কিছু নেই; এক পণ্যের হোমে আগের সব অংশ", async () => {
    await guddi(["34", "36"]);
    await project("guddi", "live");
    const at = { close: "কাছ থেকে দেখুন</h2>", why: "সাইজ বলতে অস্বস্তি", size: "সাইজ বুঝবেন যেভাবে", form: 'id="order"', steps: "অর্ডারের পর যা হবে", faq: "যা জানতে চান" };
    const order = async (path: string) => {
      const html = await (await new Browser().get(path)).text();
      return Object.entries(at).filter(([, x]) => html.includes(x)).sort((a, b) => html.indexOf(a[1]) - html.indexOf(b[1])).map(([x]) => x);
    };
    expect(await order("/p/indian-guddi-bra-4-piece-combo")).toEqual(["close", "form"]);
    expect(await order("/")).toEqual(["close", "why", "size", "form", "steps", "faq"]);
  });

  it("ছোট অর্ডার ফর্ম: খরচ এলাকার পাশে, নোট আর কুপন এক লাইনে; নোট লেখা থাকলে খোলা থাকে", async () => {
    await guddi(["34", "36"]);
    await project("innermohol", "live");
    const b = new Browser();
    const html = await (await b.get("/p/indian-guddi-bra-4-piece-combo")).text();
    expect(html).toContain("ডেলিভারি এলাকা ও খরচ *");
    expect(html).toContain('placeholder="আপনার পুরো নাম লিখুন"');
    expect(html).toContain("form-extras");
    expect(html.match(/name="note"/g)).toHaveLength(1);
    expect(html.match(/name="coupon"/g)).toHaveLength(1);
    const v = (await DB.prepare("SELECT id FROM product_variants WHERE product_id = 2 LIMIT 1").first<{ id: number }>())!;
    const bad = await (await b.order({ product_id: 2, variant_id: v.id, phone: "12", note: "সাইজ জানি না" })).text();
    expect(bad).toMatch(/<details class="coupon-box" open[^>]*><summary>নোট লিখবেন/);
  });

  it("লেখার পেজে h2 না থাকলে h3 হয় h2 (শিরোনামের ধাপ ঠিক থাকে)", async () => {
    await DB.prepare("INSERT INTO pages (title, slug, content, is_active) VALUES ('ক', 'h-test', '<h3>এক</h3><p>x</p>', 1), ('খ', 'h-test2', '<h2>এক</h2><h3>দুই</h3>', 1)").run();
    expect(await (await new Browser().get("/page/h-test")).text()).toContain('<div class="details h3-look"><h2>এক</h2><p>x</p>');
    expect(await (await new Browser().get("/page/h-test2")).text()).toContain("<h2>এক</h2><h3>দুই</h3>");
    await DB.prepare("DELETE FROM pages WHERE slug IN ('h-test', 'h-test2')").run();
  });

  it("ইনারমহলের হোম: সব পণ্য সাজানো, অর্ডার ফর্ম নেই; /p/ লিংক নিজের জায়গায় থাকে", async () => {
    await guddi(["34", "36"]);
    await project("innermohol", "live");
    const b = new Browser();
    const html = await (await b.get("/")).text();
    expect(html).not.toContain('id="order-form"');
    expect(html).toContain('href="/p/indian-guddi-bra-4-piece-combo"');
    expect(html).toContain('href="/p/wooden-wall-shelf"');
    expect(html).toContain("/custom-themes/innermohol/share.jpg");
    const p = await b.get("/p/indian-guddi-bra-4-piece-combo");
    expect(p.status).toBe(200);
    expect(await p.text()).toContain('id="order-form"');
    await DB.prepare("UPDATE products SET show_on_home = 0 WHERE id = 1").run();
    expect(await (await b.get("/")).text()).not.toContain('href="/p/wooden-wall-shelf"');
    await DB.prepare("UPDATE products SET show_on_home = 1 WHERE id = 1").run();
  });

  it("ধন্যবাদ পেজ: কলের সময় ঢাকার ঘড়ি ধরে — ১০টার আগে আজ, ১০টা–৮টা এখনই, ৮টার পর আগামীকাল", () => {
    const at = (h: number, m = 0) => callWindow(Date.UTC(2027, 0, 2, h, m) - 6 * 3600_000);
    expect([at(0), at(9, 59), at(10), at(19, 59), at(20), at(23, 59)]).toEqual(["today", "today", "now", "now", "tomorrow", "tomorrow"]);
  });

  it("গুড্ডি পণ্য না থাকলে সাধারণ হোম; অন্য পণ্যের /p/ পেজে গুড্ডির লেখা যায় না", async () => {
    await project("guddi", "live");
    const home = await (await new Browser().get("/")).text();
    expect(home).not.toContain('id="order-form"');
    const other = await (await new Browser().get("/p/wooden-wall-shelf")).text();
    expect(other).toContain('id="order-form"');
    expect(other).not.toContain("gd-hero");
    expect(other).not.toContain("ইন্ডিয়ান গুড্ডি");
  });

  it("হোম থেকে অর্ডার হয় আর ধন্যবাদ পেজে সাইজ, মোট দেখায়", async () => {
    await guddi(["34", "36"]);
    await project("guddi", "live");
    const v = (await DB.prepare("SELECT id FROM product_variants WHERE product_id = 2 AND label = '36'").first<{ id: number }>())!;
    const b = new Browser();
    const bad = await b.order({ product_id: 2, phone: "12", variant_id: v.id });
    expect(bad.status).toBe(422);
    expect(await bad.text()).toContain("gd-pick");
    const ok = await b.order({ product_id: 2, variant_id: v.id });
    expect(ok.status).toBe(303);
    const ty = await (await b.get(ok.headers.get("location")!.replace("https://shop.test", ""))).text();
    expect(ty).toContain("আপনার অর্ডারটি আমরা পেয়েছি");
    expect(ty).toContain("সাইজ ৩৬");
  });
});
