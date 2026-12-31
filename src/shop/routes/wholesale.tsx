/**
 * পাইকারি (B2B) দোকানের পেজগুলো — শুধু কাস্টম থিমের meta.wholesale চালু থাকলে (নইলে সব রুট পাশ কাটিয়ে সাধারণ দোকানে যায়)।
 * নিয়ম: লগইন ছাড়া কোনো উত্তরে (HTML, JSON, Pixel, ফিড) পাইকারি দাম যায় না। সাধারণ দোকানের দাম-দেখানো
 * রুটগুলো (কার্ট, চেকআউট, কুপন, ফিড, ল্যান্ডিং অর্ডার) তাই এখানেই ধরা বা বন্ধ করা।
 */
import { Hono } from "hono";
import { setCookie } from "hono/cookie";
import type { Child } from "hono/jsx";
import type { AppEnv, Ctx } from "../env";
import { customThemeOf } from "../custom-themes";
import { themeConfig } from "../lib/theme-config";
import { allFreeDelivery, homeSections, parseGallery, parseOptions, productVariants, redirectedSlug, activeProductBySlug, withChildren, type Category, type Product } from "../lib/products";
import { variantsForSale } from "../lib/stock";
import { sanitizeHtml } from "../lib/sanitize";
import { clientIp, isHttps, publicUrl, str, toInt } from "../lib/http";
import { bn, imageUrl, taka } from "../lib/format";
import { page } from "../lib/render";
import { Layout } from "../views/layout";
import { StoreHome } from "../views/pro";
import { PixelHead, type BrowserEvent } from "../views/pixel";
import { newEventId, purchaseGuardOn, sendPurchase, trackServer } from "../lib/capi";
import { hashPassword, verifyPassword } from "../lib/auth";
import { normalizePhone } from "../lib/phone";
import { acquireOrderLocks, checkOrderGuards, hitRateLimit, releaseOrderLocks, validateOrderInput } from "../lib/order-guard";
import { createOrder, getOrderByNo, orderPrefix } from "../lib/orders";
import { deliveryCharge, minOrderAmount } from "../lib/settings";
import { platformSettings } from "../../platform/billing";
import { courierRecordReady, orderCourierReport, platformCourierKeys } from "../lib/courier";
import { enqueueOrderCall } from "../lib/autocall";
import { liveOrder } from "../lib/live";
import { pushToShop } from "../lib/push";
import {
  allRules, buyerCart, buyerLogin, buyerLogout, cartTotals, colorNote, currentBuyer, isWholesale, MAX_LINE_QTY, orderLines, ruleOf, setCartProduct, sheetBlocks, SHOP_TYPES, type Buyer,
} from "../lib/wholesale";
import { AccountView, CartView, CheckoutView, ListView, LoginView, ProductView, RegisterView, ThanksView, type BuyerOrder, type FormProps } from "../views/wholesale";
import { notFound, ordersClosedMessage } from "./shop";

export const wholesale = new Hono<AppEnv>();
type Status = 200 | 403 | 422 | 429;

/** রুটটা শুধু পাইকারি সাইটে; অন্য দোকানে সাধারণ রুটে চলে যায় */
type Handler = (c: Ctx) => Response | Promise<Response>;
const on = (h: Handler) => async (c: Ctx, next: () => Promise<void>) => (isWholesale(c.var.settings) ? h(c) : next());

wholesale.use("*", async (c, next) => {
  if (!isWholesale(c.var.settings)) return next();
  const buyer = await currentBuyer(c);
  c.set("buyer", buyer);
  const n = buyer ? (await c.env.DB.prepare("SELECT COUNT(DISTINCT product_id) n FROM buyer_cart WHERE buyer_id = ?").bind(buyer.id).first<{ n: number }>())?.n ?? 0 : 0;
  // হেডার/ফুটার শুধু সেটিংস পায় — তাই লগইন করা দোকানের নাম সেখানেই (ডাটাবেসে কখনো সেভ হয় না)
  c.set("settings", { ...c.var.settings, _buyer: buyer?.shop_name ?? "", _cart_n: String(n) });
  await next();
});

function pixel(c: Ctx, events: BrowserEvent[] = []) {
  const all: BrowserEvent[] = [{ name: "PageView", id: newEventId("pv") }, ...events];
  for (const e of all) trackServer(c, e.name, e.id, e.params);
  return <PixelHead settings={c.var.settings} deviceId={c.var.deviceId} events={all} />;
}

function show(c: Ctx, o: { title: string; description?: string; ogImage?: string; events?: BrowserEvent[]; q?: string; status?: Status; noindex?: boolean }, body: Child) {
  if (o.noindex) c.header("X-Robots-Tag", "noindex");
  return page(c,
    <Layout title={o.title} settings={c.var.settings} description={o.description} ogImage={o.ogImage} cartCount={toInt(c.var.settings._cart_n)}
      head={pixel(c, o.events)} nav={c.var.navCats} pages={c.var.navPages} q={o.q}>{body}</Layout>, o.status ?? 200);
}
const siteName = (c: Ctx) => c.var.settings.site_name || "পাইকারি দোকান";

/** লগইনের পর কোথায় ফিরবে — শুধু নিজের সাইটের পথ */
const safeNext = (v: unknown) => { const n = str(v, 300); return /^\/(?![/\\])[^\s\\]*$/.test(n) && !/^\/(login|register|logout|admin)/.test(n) ? n : "/"; };
const needLogin = (c: Ctx, next: string) => c.redirect(`/login?next=${encodeURIComponent(next)}`, 303);

/* ---------- পণ্যের তালিকা ---------- */
const LIST = "SELECT p.*, (SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.id AND v.active = 1) AS variant_count FROM products p WHERE p.is_active = 1";
const PER = 24;

wholesale.get("/", on(async (c) => {
  const s = c.var.settings;
  const cfg = themeConfig(s);
  const Home = customThemeOf(s)?.Home ?? StoreHome;
  const [sections, rules] = await Promise.all([homeSections(c.env.DB), allRules(c.env.DB)]);
  return show(c, { title: s.seo_title || siteName(c) }, <Home s={s} cfg={cfg} sections={sections} picked={new Map()} latest={[]} buyer={c.var.buyer} rules={rules} />);
}));

wholesale.get("/c/:id{[0-9]+}", on(async (c) => {
  const all = (await c.env.DB.prepare("SELECT id, name, sort_order, parent_id, title, image, description FROM categories ORDER BY sort_order, id").all<Category>()).results;
  const cat = all.find((x) => x.id === toInt(c.req.param("id")));
  if (!cat) return notFound(c);
  const ids = withChildren(all, cat.id).slice(0, 80);
  const pageNo = Math.min(1000, Math.max(1, toInt(c.req.query("page"), 1)));
  const { results } = await c.env.DB.prepare(`${LIST} AND p.category_id IN (${ids.map(() => "?").join(",")}) ORDER BY p.sort_order, p.id LIMIT ? OFFSET ?`)
    .bind(...ids, PER + 1, (pageNo - 1) * PER).all<Product>();
  const desc = cat.description ? sanitizeHtml(cat.description) : "";
  return show(c, { title: `${cat.title || cat.name} পাইকারি — ${siteName(c)}`, description: desc.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160) || undefined },
    <ListView title={cat.title || cat.name} products={results.slice(0, PER)} more={results.length > PER} pageNo={pageNo} base={`/c/${cat.id}?`} cats={c.var.navCats ?? []} active={cat.parent_id ?? cat.id}
      subs={all.filter((x) => x.parent_id === (cat.parent_id ?? cat.id))} buyer={c.var.buyer} rules={await allRules(c.env.DB)} desc={desc} />);
}));

wholesale.get("/search", on(async (c) => {
  const q = str(c.req.query("q"), 60);
  const pageNo = Math.min(1000, Math.max(1, toInt(c.req.query("page"), 1)));
  const like = `%${q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
  const { results } = await c.env.DB.prepare(`${LIST} AND (p.name LIKE ?1 ESCAPE '\\' OR p.headline LIKE ?1 ESCAPE '\\' OR p.sku LIKE ?1 ESCAPE '\\') ORDER BY p.sort_order, p.id LIMIT ?2 OFFSET ?3`)
    .bind(like, PER + 1, (pageNo - 1) * PER).all<Product>();
  return show(c, { title: q ? `"${q}" খোঁজার ফল` : "সব পণ্য", q, noindex: !!q },
    <ListView title={q ? `"${q}" খোঁজার ফল` : "সব পণ্য"} products={results.slice(0, PER)} more={results.length > PER} pageNo={pageNo} base={`/search?${q ? `q=${encodeURIComponent(q)}&` : ""}`}
      cats={c.var.navCats ?? []} buyer={c.var.buyer} rules={await allRules(c.env.DB)} />);
}));

/* ---------- পণ্যের পেজ: অর্ডার শিট ---------- */
async function productPage(c: Ctx, p: Product, o: { error?: string; status?: Status; picks?: Map<number, number> } = {}) {
  const buyer = c.var.buyer ?? null;
  const variants = variantsForSale(p, await productVariants(c.env.DB, p.id));
  let picks = o.picks;
  if (!picks && buyer) {
    const { results } = await c.env.DB.prepare("SELECT variant_id, qty FROM buyer_cart WHERE buyer_id = ? AND product_id = ?").bind(buyer.id, p.id).all<{ variant_id: number; qty: number }>();
    picks = new Map(results.map((r) => [r.variant_id, r.qty]));
  }
  const rule = await ruleOf(c.env.DB, p.id);
  const cat = p.category_id ? await c.env.DB.prepare("SELECT id, name FROM categories WHERE id = ?").bind(p.category_id).first<{ id: number; name: string }>() : null;
  // Pixel-এ দাম শুধু লগইন করা দোকানদারের পেজে
  const params = { content_type: "product", content_ids: [String(p.id)], content_name: p.name, ...(buyer ? { value: p.price, currency: "BDT" } : {}) };
  return show(c, { title: p.meta_title || `${p.name} পাইকারি — ${siteName(c)}`, description: p.meta_description || p.short_desc || undefined, ogImage: p.image ? new URL(imageUrl(p.image), publicUrl(c)).toString() : undefined,
    events: [{ name: "ViewContent", id: newEventId("vc"), params }], status: o.status },
    <ProductView p={p} images={[p.image, ...parseGallery(p.gallery_json)].filter((k, i, a): k is string => !!k && a.indexOf(k) === i)} blocks={sheetBlocks(parseOptions(p.options_json), variants)}
      rule={rule} buyer={buyer} picks={picks ?? new Map()} category={cat} error={o.error} s={c.var.settings} />);
}

wholesale.get("/product/:slug", on(async (c) => {
  const slug = c.req.param("slug") ?? "";
  const p = await activeProductBySlug(c.env.DB, slug);
  if (p) return productPage(c, p);
  const to = await redirectedSlug(c.env.DB, slug);
  return to ? c.redirect(`/product/${encodeURIComponent(to)}`, 301) : notFound(c);
}));
wholesale.get("/p/:slug", on((c) => c.redirect(`/product/${encodeURIComponent(c.req.param("slug") ?? "")}${new URL(c.req.url).search}`, 301)));

/** অর্ডার শিট সেভ: q_<ভ্যারিয়েন্ট আইডি> = পিস (সাইজ-রং ছাড়া পণ্যে q_0) */
wholesale.post("/sheet", on(async (c) => {
  const b = await c.req.parseBody();
  const p = await c.env.DB.prepare("SELECT * FROM products WHERE id = ? AND is_active = 1").bind(toInt(b.product_id)).first<Product>();
  if (!p) return c.redirect("/", 303);
  const buyer = c.var.buyer;
  if (!buyer) return needLogin(c, `/product/${p.slug}`);
  const variants = await productVariants(c.env.DB, p.id);
  const valid = new Set(variants.length ? variants.filter((v) => v.active).map((v) => v.id) : [0]);
  const picks = new Map<number, number>();
  for (const [k, v] of Object.entries(b)) {
    const m = /^q_(\d{1,12})$/.exec(k);
    const qty = m ? toInt(normalDigits(v)) : 0;
    if (m && qty > 0 && valid.has(Number(m[1]))) picks.set(Number(m[1]), Math.min(MAX_LINE_QTY, qty));
  }
  const total = [...picks.values()].reduce((n, q) => n + q, 0);
  const rule = await ruleOf(c.env.DB, p.id);
  const inCart = await c.env.DB.prepare("SELECT 1 FROM buyer_cart WHERE buyer_id = ? AND product_id = ? LIMIT 1").bind(buyer.id, p.id).first();
  if (!total && !inCart) return productPage(c, p, { error: "কোন সাইজ কয় পিস নেবেন, সেই ঘরে সংখ্যা লিখুন।", status: 422, picks });
  if (total && total < rule.moq) return productPage(c, p, { error: `এই পণ্য সর্বনিম্ন ${bn(rule.moq)} পিস নিতে হবে। আর ${bn(rule.moq - total)} পিস যোগ করুন।`, status: 422, picks });
  await setCartProduct(c.env.DB, buyer.id, p.id, [...picks].map(([variantId, qty]) => ({ variantId, qty })));
  if (total && !inCart) trackServer(c, "AddToCart", newEventId("atc"), { content_type: "product", content_ids: [String(p.id)], content_name: p.name });
  return c.redirect("/cart", 303);
}));
/** বাংলা অঙ্কে লিখলেও চলে */
const normalDigits = (v: unknown) => String(v ?? "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));

/* ---------- রেজিস্ট্রেশন আর লগইন ---------- */
const register = (c: Ctx, f: FormProps, status: Status = 200) => show(c, { title: `দোকান রেজিস্ট্রেশন — ${siteName(c)}`, status }, <RegisterView {...f} />);
const login = (c: Ctx, f: FormProps, status: Status = 200) => show(c, { title: `লগইন — ${siteName(c)}`, status, noindex: true }, <LoginView {...f} s={c.var.settings} />);

wholesale.get("/register", on((c) => (c.var.buyer ? c.redirect("/account", 303) : register(c, { values: {}, errors: {}, next: safeNext(c.req.query("next")) }))));
wholesale.post("/register", on(async (c) => {
  const b = await c.req.parseBody();
  const v = {
    shop_name: str(b.shop_name, 100), owner_name: str(b.owner_name, 80), phone: str(b.phone, 30), shop_type: str(b.shop_type, 40),
    district: str(b.district, 40), address: str(b.address, 300), area: str(b.area, 10),
  };
  const next = safeNext(b.next);
  const password = typeof b.password === "string" ? b.password.slice(0, 200) : "";
  const phone = normalizePhone(v.phone);
  const errors: Record<string, string> = {};
  if (v.shop_name.length < 2) errors.shop_name = "দোকানের নাম লিখুন";
  if (v.owner_name.length < 2) errors.owner_name = "আপনার নাম লিখুন";
  if (!phone) errors.phone = "সঠিক মোবাইল নম্বর লিখুন (যেমন 01712345678)";
  if (!(SHOP_TYPES as readonly string[]).includes(v.shop_type)) errors.shop_type = "দোকানের ধরন বাছাই করুন";
  if (v.district.length < 2) errors.district = "জেলার নাম লিখুন";
  if (v.address.length < 5) errors.address = "বাজার বা রাস্তার নামসহ পুরো ঠিকানা লিখুন";
  if (v.area !== "inside" && v.area !== "outside") errors.area = "দোকান কোথায়, বাছাই করুন";
  if (password.length < 6) errors.password = "অন্তত ৬ অক্ষরের পাসওয়ার্ড দিন";
  if (Object.keys(errors).length) return register(c, { values: v, errors, next }, 422);
  if (!(await hitRateLimit(c.env.DB, `breg:${clientIp(c)}`, 10, 3600))) return register(c, { values: v, errors: {}, alert: "অনেকবার চেষ্টা হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন, বা আমাদের কল করুন।", next }, 429);
  const row = await c.env.DB.prepare(
    `INSERT INTO buyers (shop_name, owner_name, phone, password_hash, shop_type, district, address, area) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(phone) DO NOTHING RETURNING id`,
  ).bind(v.shop_name, v.owner_name, phone, await hashPassword(password), v.shop_type, v.district, v.address, v.area).first<{ id: number }>();
  if (!row) return register(c, { values: v, errors: { phone: "এই নম্বরে আগেই দোকান রেজিস্টার করা আছে। লগইন করুন।" }, next }, 422);
  await buyerLogin(c, row.id);
  trackServer(c, "CompleteRegistration", newEventId("reg"));
  return c.redirect(next, 303);
}));

wholesale.get("/login", on((c) => (c.var.buyer ? c.redirect("/account", 303) : login(c, { values: {}, errors: {}, next: safeNext(c.req.query("next")) }))));
wholesale.post("/login", on(async (c) => {
  const b = await c.req.parseBody();
  const next = safeNext(b.next);
  const values = { phone: str(b.phone, 30) };
  const phone = normalizePhone(values.phone);
  const bad = (alert: string, status: Status) => login(c, { values, errors: {}, alert, next }, status);
  if (!phone) return bad("সঠিক মোবাইল নম্বর লিখুন।", 422);
  if (!(await hitRateLimit(c.env.DB, `blog:${phone}`, 10, 900)) || !(await hitRateLimit(c.env.DB, `blogip:${clientIp(c)}`, 40, 900))) return bad("অনেকবার চেষ্টা হয়েছে। ১৫ মিনিট পরে আবার চেষ্টা করুন।", 429);
  const row = await c.env.DB.prepare("SELECT id, password_hash, status FROM buyers WHERE phone = ?").bind(phone).first<{ id: number; password_hash: string; status: string }>();
  if (!row || !(await verifyPassword(typeof b.password === "string" ? b.password.slice(0, 200) : "", row.password_hash))) return bad("মোবাইল নম্বর বা পাসওয়ার্ড মেলেনি।", 422);
  if (row.status !== "active") return bad("আপনার অ্যাকাউন্ট এখন বন্ধ আছে। আমাদের সাথে যোগাযোগ করুন।", 403);
  await buyerLogin(c, row.id);
  return c.redirect(next, 303);
}));
wholesale.post("/logout", on(async (c) => { await buyerLogout(c); return c.redirect("/", 303); }));

/* ---------- দোকানের অ্যাকাউন্ট: আগের অর্ডার, আবার অর্ডার ---------- */
wholesale.get("/account", on(async (c) => {
  const buyer = c.var.buyer;
  if (!buyer) return needLogin(c, "/account");
  const { results } = await c.env.DB.prepare(
    `SELECT o.id, o.order_no, o.status, o.outcome, o.total, o.created_at, (SELECT COALESCE(SUM(qty), 0) FROM order_items i WHERE i.order_id = o.id) pcs
     FROM orders o WHERE o.buyer_id = ? ORDER BY o.id DESC LIMIT 50`,
  ).bind(buyer.id).all<BuyerOrder>();
  return show(c, { title: `আমার দোকান — ${siteName(c)}`, noindex: true }, <AccountView buyer={buyer} orders={results} notice={c.req.query("r") === "none" ? "ওই অর্ডারের পণ্যগুলো এখন আর নেই।" : undefined} />);
}));
wholesale.post("/account/reorder", on(async (c) => {
  const buyer = c.var.buyer;
  if (!buyer) return needLogin(c, "/account");
  const b = await c.req.parseBody();
  const { results } = await c.env.DB.prepare(
    `SELECT i.product_id, COALESCE(i.variant_id, 0) variant_id, SUM(i.qty) qty FROM order_items i JOIN orders o ON o.id = i.order_id
     JOIN products p ON p.id = i.product_id AND p.is_active = 1
     LEFT JOIN product_variants v ON v.id = i.variant_id AND v.product_id = p.id AND v.active = 1
     WHERE o.id = ? AND o.buyer_id = ? AND (v.id IS NOT NULL OR NOT EXISTS (SELECT 1 FROM product_variants y WHERE y.product_id = p.id))
     GROUP BY i.product_id, COALESCE(i.variant_id, 0)`,
  ).bind(toInt(b.order_id), buyer.id).all<{ product_id: number; variant_id: number; qty: number }>();
  if (!results.length) return c.redirect("/account?r=none", 303);
  for (const pid of new Set(results.map((r) => r.product_id))) {
    await setCartProduct(c.env.DB, buyer.id, pid, results.filter((r) => r.product_id === pid).map((r) => ({ variantId: r.variant_id, qty: r.qty })));
  }
  return c.redirect("/cart", 303);
}));

/* ---------- কার্ট আর চেকআউট ---------- */
wholesale.get("/cart", on(async (c) => {
  const buyer = c.var.buyer;
  if (!buyer) return needLogin(c, "/cart");
  const groups = await buyerCart(c.env.DB, buyer.id);
  return show(c, { title: `কার্ট — ${siteName(c)}`, noindex: true }, <CartView groups={groups} minOrder={minOrderAmount(c.var.settings)} />);
}));
wholesale.post("/cart/remove", on(async (c) => {
  const b = await c.req.parseBody();
  if (c.var.buyer) await setCartProduct(c.env.DB, c.var.buyer.id, toInt(b.product_id), []);
  return c.redirect("/cart", 303);
}));

const closedMsg = (c: Ctx) => (c.var.shopState.accepting ? undefined : ordersClosedMessage(c.var.settings.contact_phone || ""));
function checkout(c: Ctx, buyer: Buyer, groups: Awaited<ReturnType<typeof buyerCart>>, f: Partial<FormProps> = {}, status: Status = 200) {
  return show(c, { title: `অর্ডার নিশ্চিত করুন — ${siteName(c)}`, noindex: true, status },
    <CheckoutView buyer={buyer} groups={groups} s={c.var.settings} closed={closedMsg(c)} errors={f.errors ?? {}} alert={f.alert}
      values={f.values ?? { name: buyer.owner_name, phone: buyer.phone, address: [buyer.address, buyer.district].filter(Boolean).join(", "), area: buyer.area, note: "" }} />);
}
wholesale.get("/checkout", on(async (c) => {
  const buyer = c.var.buyer;
  if (!buyer) return needLogin(c, "/checkout");
  const groups = await buyerCart(c.env.DB, buyer.id);
  const min = minOrderAmount(c.var.settings);
  if (!groups.length || groups.some((g) => g.problem) || cartTotals(groups).subtotal < min) return c.redirect("/cart", 303);
  return checkout(c, buyer, groups);
}));

wholesale.post("/order", on(async (c) => {
  const buyer = c.var.buyer;
  if (!buyer) return needLogin(c, "/checkout");
  const b = await c.req.parseBody();
  const s = c.var.settings, db = c.env.DB;
  const values = { name: str(b.name, 100), phone: str(b.phone, 30), address: str(b.address, 500), area: str(b.area, 10), note: str(b.note, 300) };
  if (!(await hitRateLimit(db, `order:${clientIp(c)}`, 10, 60))) return checkout(c, buyer, await buyerCart(db, buyer.id), { values, alert: "অনেকবার চেষ্টা করা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।" }, 429);

  const v = validateOrderInput(values);
  if (!v.ok) return checkout(c, buyer, await buyerCart(db, buyer.id), { values, errors: v.errors }, 422);
  // দুবার চাপলে একটাই অর্ডার: কার্ট পড়া থেকে খালি করা পর্যন্ত এক দোকানদারের একটাই কাজ চলে
  const locks = await acquireOrderLocks(db, `b2b-${buyer.id}`, []);
  if (!locks) return checkout(c, buyer, await buyerCart(db, buyer.id), { values, alert: "আপনার অর্ডারটি প্রসেস হচ্ছে, কয়েক সেকেন্ড অপেক্ষা করুন।" }, 429);
  try {
    const groups = await buyerCart(db, buyer.id);
    const { qty, subtotal } = cartTotals(groups);
    // দাম, সর্বনিম্ন পিস আর স্টক অর্ডারের মুহূর্তে আবার সার্ভারে হিসাব
    if (!groups.length || groups.some((g) => g.problem) || subtotal < minOrderAmount(s)) return c.redirect("/cart", 303);
    const fail = (alert: string) => checkout(c, buyer, groups, { values, alert }, 403);
    if (s.demo_mode === "1") return fail("এটা ডেমো দোকান, এখানে অর্ডার নেওয়া হয় না।");
    if (closedMsg(c)) return fail(closedMsg(c)!);
    // দোকানদার দিনে কয়েকবার অর্ডার দিতে পারেন — তাই "আগের অর্ডার বাকি" আর "একই পণ্য আবার" নিয়ম এখানে নেই, শুধু ব্ল্যাকলিস্ট
    const guard = await checkOrderGuards(db, v.phone, [], { ...s, guard_pending: "0", guard_same: "0", guard_other: "0" });
    if (!guard.ok) return fail(guard.message);

    const lines = orderLines(groups);
    const delivery = deliveryCharge(s, v.area, subtotal, allFreeDelivery(groups.map((g) => g.p)));
    const order = await createOrder(db, {
      name: values.name, phone: v.phone, address: values.address, area: v.area, note: values.note, deliveryCharge: delivery,
      deviceId: c.var.deviceId ?? null, ip: clientIp(c), userAgent: (c.req.header("user-agent") || "").slice(0, 500), fbp: c.var.fbp ?? null, fbc: c.var.fbc ?? null,
      sourceUrl: publicUrl(c).slice(0, 1000), prefix: orderPrefix(s), src: c.var.src ?? { src: "direct", camp: null }, clickId: c.var.clickId ?? null,
      extras: [["দোকান", buyer.shop_name], ["দোকানের ধরন", buyer.shop_type || "—"], ["জেলা", buyer.district || "—"], ["মোট পিস", String(qty)], ...(colorNote(groups) ? [["র‍্যান্ডম রং", colorNote(groups)] as [string, string]] : [])],
    }, lines);
    await db.batch([
      db.prepare("UPDATE orders SET buyer_id = ? WHERE id = ?").bind(buyer.id, order.id),
      db.prepare("DELETE FROM buyer_cart WHERE buyer_id = ?").bind(buyer.id),
    ]);
    const total = subtotal + delivery;
    trackServer(c, "Lead", `lead_${order.order_no}`, { content_type: "product", content_ids: groups.map((g) => String(g.p.id)), num_items: qty, value: total, currency: "BDT" });
    const quiet = (what: string) => (e: unknown) => { console.error(what, e); };
    const plat = () => platformSettings(c.env.PLATFORM_DB);
    const job = Promise.all([
      purchaseGuardOn(s) ? null : sendPurchase(db, order.id, s, { atOrder: true }).catch(quiet("purchase at order")),
      pushToShop(db, c.env.PLATFORM_DB, { title: `নতুন পাইকারি অর্ডার ${order.order_no}`, body: `${taka(total)} · ${buyer.shop_name} · ${bn(qty)} পিস`, url: `/admin/orders/${order.id}`, tag: order.order_no }).catch(quiet("push")),
      liveOrder(c.env, order.id, "order_new"),
      (async () => {
        const keys = platformCourierKeys(await plat());
        if (courierRecordReady(s, keys)) await orderCourierReport(db, s, keys, order.id, v.phone);
      })().catch(quiet("courier report")),
      (async () => {
        if (s.call_on === "1" && (await enqueueOrderCall(db, s, await plat(), order.id, v.phone))) await c.env.REMINDERS?.schedule();
      })().catch(quiet("auto call enqueue")),
    ]);
    try { c.executionCtx.waitUntil(job); } catch { await job; }
    setCookie(c, "lo", order.order_no, { path: "/", httpOnly: true, sameSite: "Lax", secure: isHttps(c), maxAge: 86400 });
    return c.redirect(`/thanks?o=${encodeURIComponent(order.order_no)}`, 303);
  } finally {
    await releaseOrderLocks(db, locks);
  }
}));

/** শুধু যে দোকানদারের অর্ডার, সে-ই দেখে (অর্ডার নম্বর আন্দাজ করলে কিছু পাওয়া যায় না) */
wholesale.get("/thanks", on(async (c) => {
  const buyer = c.var.buyer;
  if (!buyer) return needLogin(c, "/account");
  const data = await getOrderByNo(c.env.DB, str(c.req.query("o"), 30));
  if (!data || (data.order as { buyer_id?: number }).buyer_id !== buyer.id) return c.redirect("/account", 303);
  return show(c, { title: `অর্ডার ${data.order.order_no}`, noindex: true }, <ThanksView order={data.order} items={data.items} s={c.var.settings} fresh={Date.now() - Date.parse(data.order.created_at.replace(" ", "T") + "Z") < 600_000} />);
}));

/* ---------- সাধারণ দোকানের যেসব পথ দাম জানিয়ে দেয় বা লগইন ছাড়া অর্ডার নেয় — এখানে বন্ধ ---------- */
for (const path of ["/cart/add", "/cart/qty", "/coupon/check", "/t/draft", "/t/ic"]) wholesale.post(path, on((c) => c.json({ ok: false, message: "এই সাইটে লগইন করে পণ্যের পেজ থেকে অর্ডার দিন" }, 404)));
for (const path of ["/feed.xml", "/feed.csv"]) wholesale.get(path, on((c) => c.text("পাইকারি সাইটে ফিড নেই", 404)));
