import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, DB, DEMO_SHOP_ID, resetDb } from "./helpers";
import { clearShopCache } from "../src/platform/resolve";
import migration0044 from "../migrations/shop/0044_dreamdolna_delivery_time.sql";
import migration0045 from "../migrations/shop/0045_dreamdolna_logo.sql";
import migration0046 from "../migrations/shop/0046_dreamdolna_logo2.sql";
import migration0047 from "../migrations/shop/0047_dreamdolna_included.sql";
import migration0050 from "../migrations/shop/0050_dreamdolna_facts.sql";
import migration0048 from "../migrations/shop/0048_dreamdolna_26_photos.sql";
import migration0053 from "../migrations/shop/0053_dreamdolna_app_design.sql";
import { oldPath, rewriteLinks } from "../src/shop/lib/old-urls";
import { callOpen } from "../src/shop/custom-themes/dreamdolna/theme";

/** dreamdolna.com-এর আগের sitemap-এর সব লিংক — একটাও ভাঙা চলবে না */
const PRODUCTS: [string, string, number][] = [
  ["blu-18-inch", "dolna127", 1], ["Holud-18-Inch-Baby-Dolna", "dolna129", 1], ["Read-18-Inch-Bany-Dolna", "dolna131", 1],
  ["Golapi-18-Inch-baby-Dolna", "dolna132", 1], ["Marun-18-inch-Baby-Dolna", "dolna133", 1],
  ["blu-26-inch", "dolna122", 2], ["holud-26-inch", "dolna123", 2], ["golapi-26-inch", "dolna125", 2], ["read-dolna26", "dolna128", 2],
];
const cat: Record<number, number> = {};

async function live(on = true) {
  await env.PLATFORM_DB.prepare("DELETE FROM custom_projects").run();
  if (on) await env.PLATFORM_DB.prepare("INSERT INTO custom_projects (key, client_name, shop_id, status, preview_token) VALUES ('dreamdolna', 'x', ?, 'live', ?)").bind(DEMO_SHOP_ID, "0123456789abcdef0123456789abcdef").run();
  clearShopCache();
}

beforeEach(async () => {
  await resetDb();
  await DB.prepare("DELETE FROM products").run();
  await DB.prepare("DELETE FROM categories").run();
  await DB.prepare("DELETE FROM pages").run();
  for (const [n, name, slug] of [[1, "BABY DOLNA", "baby-dolna"], [2, "CHAIR DOLNA", "chair-dolna"]] as const)
    cat[n] = (await DB.prepare("INSERT INTO categories (name, slug, sort_order, meta_title) VALUES (?, ?, ?, ?) RETURNING id").bind(name, slug, n, n === 1 ? "পুরনো টাইটেল" : null).first<{ id: number }>())!.id;
  for (const [slug, sku, c] of PRODUCTS)
    await DB.prepare("INSERT INTO products (name, slug, sku, category_id, price, image, is_active, show_on_home) VALUES (?, ?, ?, ?, 1399, 'p/a.webp', 1, 1)").bind(`দোলনা ${slug}`, slug, sku, cat[c]).run();
  for (const slug of ["contact-us", "terms-and-condition", "returns-and-refunds-policy"])
    await DB.prepare("INSERT INTO pages (title, slug, content, in_menu, is_active, kind) VALUES (?, ?, '<p>x</p>', 1, 1, 'page')").bind(slug, slug).run();
  await live();
});
afterEach(() => live(false));

const OLD = ["/", "/products", "/categories", "/blogs", "/categories/baby-dolna", "/categories/chair-dolna",
  "/pages/contact-us", "/pages/terms-and-condition", "/pages/returns-and-refunds-policy", ...PRODUCTS.map(([s]) => `/products/${s}`)];

describe("পুরনো সাইটের লিংক (StoreX → SellxBD)", () => {
  it("আগের প্রতিটা লিংক সরাসরি ২০০, canonical পরিষ্কার, আর পাতার ভেতরে আমাদের ধাঁচের লিংক নেই", async () => {
    const b = new Browser();
    for (const path of OLD) {
      const r = await b.get(`${path}?fbclid=abc&utm_source=facebook`);
      expect(r.status, path).toBe(200);
      const html = await r.text();
      expect(html, path).toContain(`<link rel="canonical" href="https://shop.test${path}"/>`);
      expect(html.match(/\s(?:href|action|data-share-url)="\/(?:product|p|page|c|blog)[/"?#][^"]*/g), path).toBeNull();
    }
  });

  it("পাতার সব ভেতরের লিংক খোলে", async () => {
    const b = new Browser();
    const seen = new Set<string>();
    for (const path of ["/", "/categories/baby-dolna", "/products/blu-18-inch"]) {
      const html = await (await b.get(path)).text();
      for (const m of html.matchAll(/<a [^>]*href="(\/[^"#]*)/g)) seen.add(m[1]!.replace(/&amp;/g, "&"));
    }
    expect(seen.size).toBeGreaterThan(12);
    seen.delete("/checkout"); // খালি কার্টে কার্টে ফেরে
    for (const l of seen) expect((await b.get(l)).status, l).toBe(200);
  });

  it("আমাদের ধাঁচের লিংক, ভুল অক্ষর আর পুরনো বাকি ঠিকানা এক ধাপে ঠিক জায়গায় (query সহ)", async () => {
    const b = new Browser();
    for (const [from, to] of [
      ["/p/Holud-18-Inch-Baby-Dolna?fbclid=1", "/products/Holud-18-Inch-Baby-Dolna?fbclid=1"],
      ["/product/blu-18-inch", "/products/blu-18-inch"],
      [`/c/${cat[2]}`, "/categories/chair-dolna"],
      ["/products/holud-18-inch-baby-dolna?a=1", "/products/Holud-18-Inch-Baby-Dolna?a=1"],
      ["/categories/Baby-Dolna", "/categories/baby-dolna"],
      ["/page/contact-us", "/pages/contact-us"], ["/blog", "/blogs"], ["/track?order=A1", "/order-tracking?order=A1"], ["/pages/Contact-Us", "/pages/contact-us"],
      ["/products/blu-18-inch/?fbclid=1", "/products/blu-18-inch?fbclid=1"], ["/categories/baby-dolna/", "/categories/baby-dolna"], ["/pages/contact-us/", "/pages/contact-us"], ["/blogs/", "/blogs"], ["//evil.com/", "/evil.com"],
    ] as const) {
      const r = await b.get(from);
      expect(r.status, from).toBe(301);
      expect(r.headers.get("location"), from).toBe(to);
    }
    for (const x of ["/products/nei", "/categories/nei", "/pages/nei"]) expect((await b.get(x)).status, x).toBe(404);
  });

  it("আগের সাইটের বাকি সব ঠিকানা (ক্রলে পাওয়া) — কোথাও ৪০৪ নয়", async () => {
    const b = new Browser();
    for (const x of ["/order-tracking", "/search", "/search?q=dolna", "/cart", "/products?hotdeals=1", "/products?latest=1", "/products?special=1"]) expect((await b.get(x)).status, x).toBe(200);
    expect(await (await b.get("/order-tracking")).text()).toContain('action="/order-tracking"');
    for (const [x, to] of [["/guddi-bra?fbclid=1", "/?fbclid=1"], ["/cotton-bra", "/"], ["/from-bra", "/"], ["/shukti", "/"], ["/chapa-shutki/", "/"], ["/order/success", "/"], ["/user/login", "/order-tracking"], ["/user/register", "/order-tracking"], ["/user/profile/orders", "/order-tracking"]] as const) {
      const r = await b.get(x);
      expect(r.status, x).toBe(302);
      expect(r.headers.get("location"), x).toBe(to);
    }
  });

  it("ক্যাটাগরির নিজের মেটা টাইটেল, পণ্যের schema, sitemap আর ফিড", async () => {
    const b = new Browser();
    expect(await (await b.get("/categories/baby-dolna")).text()).toContain("<title>পুরনো টাইটেল</title>");
    const html = await (await b.get("/products/Holud-18-Inch-Baby-Dolna")).text();
    const ld = JSON.parse(/<script type="application\/ld\+json">(.*?)<\/script>/s.exec(html)![1]!);
    expect(ld).toMatchObject({ "@type": "Product", sku: "dolna129", offers: { price: 1399, priceCurrency: "BDT", url: "https://shop.test/products/Holud-18-Inch-Baby-Dolna" } });
    expect(ld.aggregateRating).toBeUndefined();
    const map = await (await b.get("/sitemap.xml")).text();
    for (const p of OLD.filter((x) => x !== "/blogs")) expect(map, p).toContain(`<loc>https://shop.test${p}</loc>`);
    expect(map).not.toMatch(/shop\.test\/(p|c|page|product)\//);
    const feed = await (await b.get("/feed.xml")).text();
    expect(feed).toContain("<g:id>dolna127</g:id>");
    expect(feed).toContain("https://shop.test/products/blu-18-inch");
  });

  it("Pixel-এ আইডি SKU; অর্ডার আর ভুলের পাতা চলে, কুকি হারায় না", async () => {
    await DB.prepare("INSERT INTO settings (key, value) VALUES ('fb_pixel_id', '1276215887549750') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
    const b = new Browser();
    const html = await (await b.get("/products/blu-18-inch")).text();
    expect(html).toContain("dolna127");
    expect(html).toContain('data-track-id="dolna127"');
    expect(html).toMatch(/content_ids[^\]]*dolna127/);
    const id = (await DB.prepare("SELECT id FROM products WHERE slug = 'blu-18-inch'").first<{ id: number }>())!.id;
    const bad = await b.fetch("/order", { method: "POST", body: new URLSearchParams({ source: "landing", product_id: String(id), name: "", phone: "1", address: "", area: "inside" }) } as RequestInit);
    expect(bad.status).toBe(422);
    expect(await bad.text()).toContain('id="order"');
    const ok = await b.fetch("/order", { method: "POST", body: new URLSearchParams({ source: "landing", product_id: String(id), name: "রহিম", phone: "01711223344", address: "মালতিনগর, বগুড়া সদর, বগুড়া", area: "outside" }) } as RequestInit);
    expect(ok.status).toBe(303);
    const thanks = await b.get("/thanks");
    expect(thanks.status).toBe(200);
    expect(await thanks.text()).toMatch(/content_ids[^\]]*dolna127/);
  });

  it("প্যানেল: বড় হাতের অক্ষরের লিংক সেভে বদলায় না; ক্যাটাগরির লিংক বদলানো যায়, দুটোতে এক লিংক নয়", async () => {
    const a = await adminBrowser();
    const p = (await DB.prepare("SELECT id FROM products WHERE slug = 'Holud-18-Inch-Baby-Dolna'").first<{ id: number }>())!;
    const f = new FormData();
    for (const [k, v] of Object.entries({ name: "হলুদ", slug: "Holud-18-Inch-Baby-Dolna", price: "1450", is_active: "1", category_id: String(cat[1]) })) f.set(k, v);
    expect((await a.fetch(`/admin/products/${p.id}`, { method: "POST", body: f } as RequestInit)).status).toBe(303);
    expect(await DB.prepare("SELECT slug, price FROM products WHERE id = ?").bind(p.id).first()).toEqual({ slug: "Holud-18-Inch-Baby-Dolna", price: 1450 });
    const save = (slug: string) => { const x = new FormData(); x.set("full", "1"); x.set("name", "BABY DOLNA"); x.set("slug", slug); return a.fetch(`/admin/categories/${cat[1]}`, { method: "POST", body: x } as RequestInit); };
    expect((await save("chair-dolna")).status).toBe(422);
    expect((await save("baby-dolna")).status).toBe(303);
    expect(await (await a.get(`/admin/categories/${cat[1]}/edit`)).text()).toContain('name="slug" value="baby-dolna"');
  });

  it("সারা দেশে এক চার্জ: এলাকা বাছাই নেই, এক সারি; চার্জ বা সময় আলাদা হলে দুই ঘর ফেরে", async () => {
    const set = async (v: Record<string, string>) => {
      for (const [k, x] of Object.entries(v)) await DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(k, x).run();
      clearShopCache();
    };
    await set({ delivery_inside: "100", delivery_outside: "100", delivery_time_inside: "৩-৫ কার্যদিবস", delivery_time_outside: "৩-৫ কার্যদিবস" });
    await DB.prepare("UPDATE pages SET content = '<p>সাধারণত পণ্য ৩-৫ কার্যদিবসের মধ্যে ডেলিভারি করা হয়।</p>' WHERE slug = 'terms-and-condition'").run();
    // মাইগ্রেশন 0044: শুধু এই দোকানের সময় বদলায়
    const sql = migration0044.replace(/^--.*$/gm, "").split(";").map((x) => x.trim()).filter(Boolean);
    for (const q of sql) await DB.prepare(q).run();
    clearShopCache();
    const b = new Browser();
    expect(await (await b.get("/pages/terms-and-condition")).text()).toContain("২-৩ দিনের মধ্যে ডেলিভারি করা হয়");
    const html = await (await b.get("/products/blu-18-inch")).text();
    expect(html).toContain('class="one-area-row');
    expect(html).toContain("<small>সারা বাংলাদেশে মাত্র</small>");
    expect(html).toContain("২-৩ দিনের মধ্যে ডেলিভারি পেয়ে যাবেন");
    expect(html).not.toContain("ঢাকার ভিতরে");
    expect(html).not.toContain("ঢাকার বাইরে");
    expect(html.match(/name="area"/g)).toHaveLength(1);

    const id = (await DB.prepare("SELECT id FROM products WHERE slug = 'blu-18-inch'").first<{ id: number }>())!.id;
    const ok = await b.fetch("/order", { method: "POST", body: new URLSearchParams({ source: "landing", product_id: String(id), name: "রহিম", phone: "01711223344", address: "মালতিনগর, বগুড়া সদর, বগুড়া", area: "outside" }) } as RequestInit);
    expect(ok.status).toBe(303);
    const o = (await DB.prepare("SELECT id, delivery_charge, total FROM orders").first<{ id: number; delivery_charge: number; total: number }>())!;
    expect([o.delivery_charge, o.total]).toEqual([100, 1499]);
    const a = await adminBrowser();
    for (const path of [`/admin/orders/${o.id}`, `/admin/orders/${o.id}/edit`, `/admin/orders/${o.id}/invoice`, "/admin/orders", "/admin/orders/new"]) {
      const r = await a.get(path);
      expect(r.status, path).toBe(200);
      expect(await r.text(), path).not.toMatch(/ঢাকার (ভিতরে|বাইরে)/);
    }

    await set({ delivery_outside: "150" });
    const two = await (await b.get("/products/blu-18-inch")).text();
    expect(two).not.toContain('class="one-area-row');
    expect(two).not.toContain("সারা বাংলাদেশে মাত্র");
    expect(two.match(/name="area"/g)).toHaveLength(2);
    await set({ delivery_outside: "100" });
    await live(false);
    expect((await (await b.get("/p/blu-18-inch")).text()).match(/name="area"/g)).toHaveLength(2);
  });

  it("নতুন লোগো: কমলা হেডার আর ফুটারে সাদা, আইকন আলাদা; অন্য দোকানের লোগো বদলায় না", async () => {
    const run = async () => { for (const q of migration0045.replace(/^--.*$/gm, "").split(";").map((x) => x.trim()).filter(Boolean)) await DB.prepare(q).run(); clearShopCache(); };
    const get = async (k: string) => (await DB.prepare("SELECT value FROM settings WHERE key = ?").bind(k).first<{ value: string }>())?.value;
    await DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('logo', 'x/old.png')").run();
    await DB.prepare("UPDATE products SET sku = 'zz' WHERE sku = 'dolna127'").run();
    await run();
    expect(await get("logo")).toBe("x/old.png");
    await DB.prepare("UPDATE products SET sku = 'dolna127' WHERE sku = 'zz'").run();
    await run();
    expect([await get("logo"), await get("logo_before")]).toEqual(["demo/dreamdolna-logo.svg", "x/old.png"]);
    for (const q of migration0046.replace(/^--.*$/gm, "").split(";").map((x) => x.trim()).filter(Boolean)) await DB.prepare(q).run();
    clearShopCache();
    const html = await (await new Browser().get("/")).text();
    expect(html).toContain('src="/demo-img/dreamdolna2-anim.svg"');
    expect(html).toContain('src="/demo-img/dreamdolna2-logo-white.svg"');
    expect(html).toContain('href="/demo-img/dreamdolna-icon.png"');
  });

  it("সাথে কী কী থাকে: ১৮ আর ২৬ ইঞ্চির তথ্য; মেনু থিমের নিজের", async () => {
    await DB.prepare("UPDATE products SET features = 'ম্যাটেরিয়াল: ১০০% কটন সুতা', details_html = '<ul><li>আরামদায়ক গদি</li><li>উন্নতমানের রশি</li></ul>' WHERE category_id = ?").bind(cat[1]).run();
    await DB.prepare("UPDATE products SET features = 'ম্যাটেরিয়াল: ১০০% কটন সুতা', details_html = '<ul><li>দোলনা ঝুলানোর জন্য এস হুক আর শিকল</li></ul>' WHERE category_id = ?").bind(cat[2]).run();
    for (let i = 0; i < 2; i++) for (const q of `${migration0047}\n${migration0050}\n${migration0053}`.replace(/^--.*$/gm, "").split(";").map((x) => x.trim()).filter(Boolean)) await DB.prepare(q).run();
    clearShopCache();
    const b = new Browser();
    const small = await (await b.get("/products/Read-18-Inch-Bany-Dolna")).text();
    expect(small.match(/১৬ মিলি রডের ২টা রাউন্ড ফ্রেম/g)).toHaveLength(1); // দুবার চালালেও একবার
    expect(small).toContain("ব্লু কালারের ১টি বসার গদি");
    expect(small).toContain("প্রায় ৬ ফিট চায়না রশি");
    expect(small.match(/<dt>উচ্চতা<\/dt>/g)).toHaveLength(1);
    expect(small).toContain("<b>৫০-৬০</b><small>কেজি</small>");
    expect(small).toMatch(/dd-cod[^]{0,200}href="#order"[^>]*>এখনই অর্ডার করুন/);
    expect(small).toContain("১০০% কালার গ্যারান্টি</li>");
    expect(small).not.toMatch(/কালার বাছুন|কীভাবে ঝুলাবেন|৫ বছর/);
    expect(small).not.toContain('name="note"');
    expect(small).toMatch(/dd-free[^]*সাথে ফ্রি পাচ্ছেন[^]*demo-img\/dd-godi-18-\w+\.webp[^]*এখনই অর্ডার করুন[^]*demo-img\/dd-frame-18-\w+\.webp/); // ফ্রি জিনিস অর্ডার বোতামের উপরে
    expect(small).not.toMatch(/লাল কালারের ২টি|ফ্রি:|ফ্রেম: /);
    expect(small).not.toMatch(/পণ্যের বিস্তারিত|ডেলিভারি আর পেমেন্ট/);
    expect(small).toContain("dd-menu");
    expect(small.match(/class="px-drawer[ "]/g)).toHaveLength(1);
    const big = await (await b.get("/products/read-dolna26")).text();
    expect(big).toContain("১৬ মিলি রডের ২টা রাউন্ড ফ্রেম");
    expect(big).toContain("লাল কালারের ২টি গদি");
    expect(big).toMatch(/demo-img\/dd-frame-26-\w+\.webp/);
    expect(big).toContain("/demo-img/dd-godi-26.webp");
    expect(big).toContain("/demo-img/dd-shikol.webp");
    expect(big).toContain("৩ ফিট এসএস শিকল আর ১টি এস হুক");
    expect(big).not.toMatch(/৬ ফিট|ব্লু কালারের/);
  });

  it("অন্য কালারের দোলনা: বাকি কালারগুলো, নিচে একই রঙের অন্য মাপ", async () => {
    await DB.prepare("UPDATE products SET name = 'হলুদ কালার 18 ইঞ্চি দোলনা' WHERE sku = 'dolna129'").run();
    await DB.prepare("UPDATE products SET name = 'হলুদ কালার ২৬ ইঞ্চি দোলনা', price = 2899 WHERE sku = 'dolna123'").run();
    clearShopCache();
    const part = async (u: string) => (await (await new Browser().get(u)).text()).match(/<section class="dd-others">[^]*?<\/section>/)![0];
    const links = (h: string) => [...h.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    const small = await part("/products/Marun-18-inch-Baby-Dolna");
    expect(links(small)).toEqual(["/products/blu-18-inch", "/products/Holud-18-Inch-Baby-Dolna", "/products/Read-18-Inch-Bany-Dolna", "/products/Golapi-18-Inch-baby-Dolna", "/categories/chair-dolna"]);
    expect(small).toContain("<b>হলুদ কালার</b>");
    const big = await part("/products/holud-26-inch");
    expect(links(big)).toEqual(["/products/blu-26-inch", "/products/golapi-26-inch", "/products/read-dolna26", "/categories/baby-dolna"]);
    expect(big).toContain("ছোটদের জন্য লাগবে?");
    expect(big).toContain("১৮ ইঞ্চি দোলনা, ৳১,৩৯৯");
    expect(big).toContain("data-dd-strip");
    await DB.prepare("UPDATE products SET stock_status = 'out' WHERE sku = 'dolna127'").run();
    clearShopCache();
    expect(await part("/products/Marun-18-inch-Baby-Dolna")).not.toContain("blu-18-inch");
  });

  it("নতুন ডিজাইন: হোমে সব পণ্যের লিংক, তালিকায় মাপ ধরে ভাগ, পণ্যে ফর্মের শিট, ভুল হলে শিট খোলা, ধন্যবাদে অন্য কালার", async () => {
    await DB.prepare("UPDATE products SET name = 'লাল কালার ২৬ ইঞ্চি চেয়ার দোলনা', image = 'demo/dreamdolna-26c-red.jpg' WHERE sku = 'dolna128'").run();
    clearShopCache();
    const b = new Browser();
    const home = await (await b.get("/")).text();
    for (const [slug] of PRODUCTS) expect(home, slug).toContain(`href="/products/${slug}"`);
    expect(home).toContain('data-dd-link="#order"');
    // ছবি চাপলে ক্যাটাগরি, বোতাম চাপলে পণ্য
    expect(home).toMatch(/href="\/categories\/chair-dolna" class="dd-pic"/);
    expect(home).not.toContain('data-dd-link="true"');
    expect(home).toContain("/demo-img/dd-full-26-red.webp"); // পোস্টারের বদলে পুরো দোলনার ছবি
    // দ্রুত লোড: দরকারি CSS ভেতরে, পুরোটা পরে; ফন্ট নিজের সার্ভার থেকে
    expect(home).toMatch(/<style>:root[^]*\.dd-card[^]*id="own-fonts" media="print">@font-face\{font-family:'Hind Siliguri'/);
    expect(home).toMatch(/dreamdolna\/style\.css\?v=\d+" media="print" data-css/);
    expect(home).not.toContain("fonts.googleapis.com");
    expect(home).toMatch(/dd-tabs[^]*href="\/order-tracking"[^]*href="\/products"/);
    const all = await (await b.get("/products")).text();
    expect(all.match(/class="wrap dd-group"/g)).toHaveLength(2);
    expect(all.match(/<article class="dd-card">/g)).toHaveLength(9);
    const one = await (await b.get("/categories/chair-dolna")).text();
    expect(one.match(/<article class="dd-card">/g)).toHaveLength(4);
    expect(one).toMatch(/href="\/categories\/chair-dolna" class="on"/);
    const p = await (await b.get("/products/read-dolna26")).text();
    expect(p).toContain('data-sheet=""');
    expect(p).toContain(">১/২<"); // পুরো দোলনা + পোস্টার
    const { id } = (await DB.prepare("SELECT id FROM products WHERE sku = 'dolna128'").first<{ id: number }>())!;
    const send = (phone: string) => b.post("/order", { source: "landing", product_id: String(id), name: "রহিম", phone, address: "বাসা ১২, রোড ৩, ধানমন্ডি, ঢাকা", area: "outside" });
    expect(await (await send("123")).text()).toContain('data-sheet="open"');
    expect((await send("01712345678")).status).toBe(303);
    await DB.prepare("INSERT INTO settings (key, value) VALUES ('whatsapp', '01300901666') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
    const ty = await (await b.get("/thanks")).text();
    expect(ty).toContain("dd-thanks");
    // অন্য পণ্য নেই (দ্বিতীয়বার অর্ডার ঠেকাতে); WhatsApp-এ অর্ডারের তথ্য লেখা থাকে
    expect(ty).not.toContain("/products/blu-26-inch");
    expect(ty).toContain("চাইলে নিজেই ভেরিফাই করে নিন");
    const wa = decodeURIComponent(ty.match(/wa\.me\/\d+\?text=([^"]+)/)![1]!);
    for (const x of ["অর্ডার নম্বর: ", "নাম: রহিম", "মোবাইল: 01712345678", "ঠিকানা: বাসা ১২", "ডেলিভারি চার্জসহ"]) expect(wa).toContain(x);
    // ভেরিফাইয়ের কলের সময়, ঢাকার ঘড়িতে সকাল ১০টা - রাত ১০টা (ডাটাবেসে UTC)
    expect(["2027-01-02 03:59:59", "2027-01-02 04:00:00", "2027-01-02 15:59:59", "2027-01-02 16:00:00"].map(callOpen)).toEqual([false, true, true, false]);
    expect(ty).not.toContain('href="/products/read-dolna26"');
  });

  it("২৬ ইঞ্চির নতুন ছবি প্রথমে, আগের ছবিগুলো পরে থাকে", async () => {
    await DB.prepare("UPDATE products SET image = 'x/a.webp', gallery_json = '[\"x/b.webp\",\"x/c.webp\"]' WHERE sku = 'dolna128'").run();
    await DB.prepare("UPDATE products SET image = 'x/d.webp', gallery_json = NULL WHERE sku = 'dolna127'").run();
    for (let i = 0; i < 2; i++) for (const q of migration0048.replace(/^--.*$/gm, "").split(";").map((x) => x.trim()).filter(Boolean)) await DB.prepare(q).run();
    const r = await DB.prepare("SELECT image, gallery_json FROM products WHERE sku = 'dolna128'").first<{ image: string; gallery_json: string }>();
    expect(r!.image).toBe("demo/dreamdolna-26-red.jpg");
    expect(JSON.parse(r!.gallery_json)).toEqual(["x/a.webp", "x/b.webp", "x/c.webp"]);
    clearShopCache();
    const page = await (await new Browser().get("/products/read-dolna26")).text();
    expect(page).toContain("data-pp-slides");
    expect(page).toContain(">১/৪<");
    expect(page.match(/data-pp-thumb=/g)).toHaveLength(4);
    expect((await DB.prepare("SELECT image FROM products WHERE sku = 'dolna127'").first<{ image: string }>())!.image).toBe("x/d.webp");
  });

  it("অন্য দোকানে কিছু বদলায় না: /products, /categories ৪০৪, canonical যোগ হয় না, slug ছোট হাতের", async () => {
    await live(false);
    const b = new Browser();
    for (const x of ["/products", "/products/blu-18-inch", "/categories", "/categories/baby-dolna", "/pages/contact-us", "/blogs", "/order-tracking"]) expect((await b.get(x)).status, x).toBe(404);
    const html = await (await b.get(`/c/${cat[1]}`)).text();
    expect(html).not.toContain('rel="canonical"');
    expect(html).toContain('href="/product/blu-18-inch"');
    const a = await adminBrowser();
    expect(await (await a.get(`/admin/categories/${cat[1]}/edit`)).text()).not.toContain('name="slug"');
  });

  it("লিংক বদলানোর নিয়ম", () => {
    const m = new Map([["3", "baby-dolna"]]);
    expect(oldPath("/p/A-b#order", m)).toBe("/products/A-b#order");
    expect(oldPath("/c/3?page=2", m)).toBe("/categories/baby-dolna?page=2");
    expect(oldPath("/c/9", m)).toBe("/c/9");
    expect(oldPath("/privacy", m)).toBe("/privacy");
    expect(oldPath("/track/invoice?a=1", m)).toBe("/track/invoice?a=1");
    expect(rewriteLinks('<a href="/cart"><a class="x" href="/c/3">', m)).toBe('<a href="/cart"><a class="x" href="/categories/baby-dolna">');
  });
});
