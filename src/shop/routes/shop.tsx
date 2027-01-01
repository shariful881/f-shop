import { clickIdFromUrl, orderSrc } from "../lib/order-source";
import { orderEmailTargets, sendOrderEmail } from "../lib/order-email";
import { liveOrder } from "../lib/live";
import { enqueueOrderCall } from "../lib/autocall";
import { Hono } from "hono";
import { dateBn } from "../../platform/blog";
import { platformSettings } from "../../platform/billing";
import { cachedCourierRecords, courierRecordReady, orderCourierReport, platformCourierKeys } from "../lib/courier";
import { getCookie, setCookie } from "hono/cookie";
import type { AppEnv, Ctx } from "../env";
import { Layout } from "../views/layout";
import { CartPage, CheckoutPage, HomePage, LandingPage, NotFoundPage, ThanksPage, type FormState } from "../views/shop";
import { customThemeOf } from "../custom-themes";
import { customMetaOf } from "../custom-themes/meta";
import { ComingSoonPage, ListingPage, SORTS, StoreHome, TrackPage } from "../views/pro";
import { normalizePhone } from "../lib/phone";
import { sha256Hex } from "../lib/auth";
import { InvoicePage } from "../views/invoice";
import { sanitizeHtml } from "../lib/sanitize";
import { adminToken } from "../middleware/admin-auth";
import { themeConfig } from "../lib/theme-config";
import { GADS_RE, GADS_LABEL_RE, themeOf } from "../lib/settings";
import { allFreeDelivery, activeProductBySlug, redirectedSlug, activeProductsByIds, cartLines, homeSections, parseGallery, withChildren, type Category, linesSubtotal, productVariants, type Product } from "../lib/products";
import { addToCart, clearCart, maxQty, readCart, readCartEntries, removeFromCart, setCartQty, upsertCart } from "../lib/cart";
import { ProductPage } from "../views/product";
import { landingChrome, parseLanding } from "../lib/landing";
import { areaLabel, createOrder, getOrderByNo, orderPrefix } from "../lib/orders";
import { checkCoupon, normalizeCode } from "../lib/coupons";
import { deliveryCharge, minOrderAmount, oneArea } from "../lib/settings";
import { publicOrigin, clientIp, isHttps, publicUrl, str, toInt, wantsJson } from "../lib/http";
import { bn, imageUrl, taka } from "../lib/format";
import { page } from "../lib/render";
import { newEventId, purchaseGuardOn, sendPurchase, trackServer, type CustomData } from "../lib/capi";
import { PixelHead, type BrowserEvent } from "../views/pixel";
import { validateOrderInput, checkOrderGuards, guardConfig, acquireOrderLocks, releaseOrderLocks, hitRateLimit, ORDER_RATE_LIMIT } from "../lib/order-guard";
import { isUuid } from "../middleware/device";
import { markConverted, saveDraft } from "../lib/incomplete";
import { SOLD_OUT_MSG, soldOut, variantsForSale } from "../lib/stock";
import { feedItems, feedOn, toFeedCsv, toRss } from "../lib/feed";
import { advanceAmount, advanceConfig, needsAdvance, normalizeTrx, payMethods } from "../lib/payment";
import { ownRecords, riskOf, sharedRecords, type CourierSummary } from "../lib/fraud";
import { cleanFillMs, cleanFp, decide, localSignals, recordSignals, saveDecision, spamCount, spamLevel, spamOn } from "../lib/spam";
import { saveSettings } from "../lib/settings";
import { productReviews, reviewableOrder } from "../lib/reviews";
import { ReviewPage, ReviewsBlock, type ReviewFormState } from "../views/reviews";
import { imageStorageKey } from "../env";
import { pushToShop } from "../lib/push";
import { isWholesale } from "../lib/wholesale";
import { canonicalPath, categorySlug, categorySlugs, oldPath, oldUrls, productBase, rewriteLinks, trackId, trackIds } from "../lib/old-urls";
import { wholesale } from "./wholesale";

export const shop = new Hono<AppEnv>();

/**
 * পুরনো সাইটের লিংক রাখা দোকান (meta.urls): পাতার সব লিংক আর রিডাইরেক্ট পুরনো ধাঁচে, সাথে canonical।
 * অন্য দোকানে কিছুই করে না।
 */
shop.use("*", async (c, next) => {
  if (!oldUrls(c.var.settings)) return next();
  const meta = customMetaOf(c.var.settings);
  const url = new URL(c.req.url);
  if (c.req.method === "GET" || c.req.method === "HEAD") {
    // একটা পেজের একটাই ঠিকানা: www → মূল ডোমেইন, শেষের / বাদ (আগের সাইটেও তাই ছিল); অ্যাডের query থেকে যায়
    const path = url.pathname.replace(/^\/{2,}/, "/").replace(/(.)\/+$/, "$1");
    if (meta?.site && url.hostname === `www.${meta.site.host}`) return c.redirect(`https://${meta.site.host}${path}${url.search}`, 301);
    const to = meta?.moved?.[path];
    if (to) return c.redirect(to + url.search, 302);
    if (path !== url.pathname) return c.redirect(path + url.search, 301);
  }
  await next();
  const res = c.res;
  const loc = res.headers.get("location");
  const html = (res.headers.get("content-type") || "").includes("text/html");
  if (!loc && !html) return;
  const headers = new Headers(res.headers);
  const cats = await categorySlugs(c.env.DB);
  if (loc) {
    if (loc.startsWith("/")) headers.set("location", oldPath(loc, cats));
    c.res = undefined;
    c.res = new Response(res.body, { status: res.status, headers });
    return;
  }
  let out = rewriteLinks(await res.text(), cats);
  let head = "";
  const canon = res.status === 200 && c.req.method === "GET" ? canonicalPath(url) : null;
  if (canon) {
    const full = ((url.hostname === meta?.site?.host ? `https://${url.hostname}` : publicOrigin(c)) + canon).replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    head += `<link rel="canonical" href="${full}"/><meta property="og:url" content="${full}"/>`;
  }
  if (meta?.site && url.hostname === meta.site.host) {
    if (meta.site.gsc) head += `<meta name="google-site-verification" content="${meta.site.gsc}"/>`;
    if (meta.site.clarity) head += `<script>(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${meta.site.clarity}");</script>`;
  }
  if (head) out = out.replace("</title>", `</title>${head}`);
  headers.delete("content-length");
  c.res = undefined;
  c.res = new Response(out, { status: res.status, headers });
});

/** কার্টের লাইন, প্রতিটার পরিমাণ দোকানের সর্বোচ্চ সীমার মধ্যে */
async function shopCartLines(c: Ctx, entries = readCartEntries(c)): Promise<Product[]> {
  const max = maxQty(c.var.settings);
  return (await cartLines(c.env.DB, entries)).map((l) => ({ ...l, qty: Math.min(max, l.qty ?? 1) }));
}

/* প্রো থিমে হেডারের ক্যাটাগরি মেনু (যেসব ক্যাটাগরিতে চালু পণ্য আছে) */
shop.use("*", async (c, next) => {
  if (c.req.method === "GET") {
    // দোকান সাময়িক বন্ধ: ল্যান্ডিং পেজ, অর্ডার, ধন্যবাদ, ট্র্যাকিং খোলা; অ্যাডমিন লগইন থাকলে সব দেখা যায়
    const cfg = themeConfig(c.var.settings);
    const p = c.req.path;
    if (cfg.coming_soon === "1" && !adminToken(c) && (p === "/" || /^\/(c|search|cart|checkout|products|categories)(\/|$)/.test(p))) {
      c.header("X-Robots-Tag", "noindex");
      return page(c, <ComingSoonPage s={c.var.settings} cfg={cfg} />);
    }
    c.set("navCats", await navCategories(c.env.DB));
    const nav: { title: string; slug: string; href?: string }[] = (await c.env.DB.prepare("SELECT title, slug FROM pages WHERE is_active = 1 AND in_menu = 1 AND kind = 'page' ORDER BY sort_order, id LIMIT 12").all<{ title: string; slug: string }>()).results;
    if (await c.env.DB.prepare("SELECT 1 FROM pages WHERE kind = 'post' AND is_active = 1 LIMIT 1").first()) nav.push({ title: "ব্লগ", slug: "blog", href: "/blog" });
    c.set("navPages", nav);
  }
  await next();
});

/* পাইকারি সাইট (meta.wholesale): দাম-দেখানো সব পেজ আর কার্ট/অর্ডারের পথ এখানেই ধরা পড়ে — অন্য দোকানে কিছুই করে না */
shop.route("/", wholesale);

async function navCategories(db: D1Database) {
  const { results } = await db.prepare(
    // মেনুতে শুধু উপরের ক্যাটাগরি — নিজের বা সাব-ক্যাটাগরির চালু পণ্য থাকলে
    `SELECT c.id, c.name FROM categories c WHERE c.parent_id IS NULL AND EXISTS (SELECT 1 FROM products p WHERE p.is_active = 1
       AND (p.category_id = c.id OR p.category_id IN (SELECT x.id FROM categories x WHERE x.parent_id = c.id))) ORDER BY c.sort_order, c.id LIMIT 30`,
  ).all<{ id: number; name: string }>();
  return results;
}

/* ---------- Facebook ট্র্যাকিং ---------- */
type TrackEvent = BrowserEvent & { serverAlreadySent?: boolean };

/**
 * পেজের Pixel কোড বানায়: PageView + পেজের নিজস্ব ইভেন্ট।
 * প্রতিটার জন্য একই event_id দিয়ে সার্ভার থেকেও (CAPI) পাঠায়, রেসপন্সের পরে।
 */
function pixel(c: Ctx, events: TrackEvent[] = []) {
  const all: TrackEvent[] = [{ name: "PageView", id: newEventId("pv") }, ...events];
  for (const e of all) if (!e.serverAlreadySent) trackServer(c, e.name, e.id, e.params);
  return <PixelHead settings={c.var.settings} deviceId={c.var.deviceId} events={all.map(({ serverAlreadySent, ...e }) => e)} />;
}

function productData(c: Ctx, products: Product[]): CustomData {
  return {
    content_type: "product",
    content_ids: products.map((p) => trackId(c.var.settings, p)),
    contents: products.map((p) => ({ id: trackId(c.var.settings, p), quantity: p.qty ?? 1, item_price: p.price })),
    num_items: products.reduce((n, p) => n + (p.qty ?? 1), 0),
    value: linesSubtotal(products),
    currency: "BDT",
  };
}

/* ---------- হোম ---------- */
shop.get("/", async (c) => {
  const s = c.var.settings;
  // এক পণ্যের কাস্টম সাইট: হোম পেজেই সেই পণ্যের ল্যান্ডিং + অর্ডার ফর্ম
  const ctm = customMetaOf(s);
  if (ctm?.single) {
    const one = await c.env.DB.prepare("SELECT * FROM products WHERE is_active = 1 AND instr(slug, ?) > 0 ORDER BY sort_order, id LIMIT 1").bind(ctm.featured ?? "").first<Product>();
    if (one) return renderLanding(c, one, undefined, 200, true);
  }
  const sections = await homeSections(c.env.DB);
  const cfg = themeConfig(s);
  const on = (k: string) => cfg[`sec_${k}`] === "1";
  // নিজে বাছাই করা অফারের পণ্য আর নতুন পণ্য
  const ids = [1, 2, 3].filter((n) => on(`offer${n}`)).flatMap((n) => (cfg[`offer${n}_products`] || "").split(",")).map((x) => parseInt(x, 10)).filter((n) => n > 0);
  const picked = new Map<number, Product>();
  if (ids.length) {
    const { results } = await c.env.DB.prepare(`${LISTING_SQL} AND p.id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all<Product>();
    for (const p of results) picked.set(p.id, p);
  }
  // কয়েকটা পণ্যের কাস্টম সাইট: হোমে সব চালু পণ্য
  const all = ctm?.catalog || ctm?.homeAll
    ? (await c.env.DB.prepare(`${LISTING_SQL} ORDER BY p.sort_order, p.id LIMIT 60`).all<Product>()).results
    : undefined;
  const latest = on("latest")
    ? (await c.env.DB.prepare(`${LISTING_SQL} ORDER BY p.id DESC LIMIT ?`).bind(Math.min(12, parseInt(cfg.latest_count || "8", 10))).all<Product>()).results
    : [];
  return page(c,
    <Layout title={s.seo_title || s.site_name || "দোকান"} settings={s} cartCount={readCart(c).length} head={pixel(c)} nav={c.var.navCats} pages={c.var.navPages}
      ogImage={!s.seo_image && ctm?.share ? new URL(ctm.share, publicUrl(c)).toString() : undefined}>
      {(() => { const Home = customThemeOf(s)?.Home ?? StoreHome; return <Home s={s} cfg={cfg} sections={sections} picked={picked} latest={latest} all={all} />; })()}
    </Layout>,
  );
});

/** Google-এর জন্য পণ্যের তথ্য (schema.org Product) — রেটিং শুধু আসল রিভিউ থাকলে */
function productSchema(c: Ctx, p: Product) {
  const origin = publicOrigin(c);
  const out = p.stock_status === "out" || (p.track_stock === 1 && (p.stock ?? 0) <= 0);
  const data = {
    "@context": "https://schema.org", "@type": "Product", name: p.name,
    image: [p.image, ...parseGallery(p.gallery_json)].filter((k): k is string => !!k).map((k) => new URL(imageUrl(k), origin).toString()),
    description: p.meta_description || p.short_desc || p.name,
    ...(p.sku ? { sku: p.sku } : {}),
    brand: { "@type": "Brand", name: p.brand || c.var.settings.site_name || "" },
    ...((p.rating_count ?? 0) > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating_avg, reviewCount: p.rating_count } } : {}),
    offers: { "@type": "Offer", url: `${origin}${productBase(c.var.settings)}${encodeURIComponent(p.slug)}`, priceCurrency: "BDT", price: p.price,
      availability: `https://schema.org/${out ? "OutOfStock" : "InStock"}`, itemCondition: "https://schema.org/NewCondition" },
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/* ---------- ল্যান্ডিং পেজ ---------- */
async function renderLanding(c: Ctx, p: Product, form?: FormState, status: 200 | 422 | 429 | 403 = 200, home = false) {
  const s = c.var.settings;
  const Landing = customThemeOf(s)?.Landing ?? LandingPage;
  // এক পণ্যের কাস্টম সাইটে একাধিক পণ্য (যেমন দুই রকম কম্বো) থাকলে বাছার জন্য সবগুলো
  const ctm = customMetaOf(s);
  const siblings = ctm?.urls
    // একই ক্যাটাগরির পণ্য (অন্য রং, নিজেরটাসহ) আগে, তারপর অন্য ক্যাটাগরির
    ? (await c.env.DB.prepare("SELECT * FROM products WHERE is_active = 1 ORDER BY (category_id IS ?) DESC, sort_order, id LIMIT 24").bind(p.category_id).all<Product>()).results
    : ctm?.single || ctm?.catalog
    ? (await c.env.DB.prepare("SELECT * FROM products WHERE is_active = 1 ORDER BY sort_order, id LIMIT 6").all<Product>()).results
    : undefined;
  const variants = variantsForSale(p, await productVariants(c.env.DB, p.id));
  const cfg = themeConfig(s);
  const head = <>{pixel(c, [{ name: "ViewContent", id: newEventId("vc"), params: { ...productData(c, [p]), content_name: p.name } }])}{ctm?.urls && productSchema(c, p)}</>;
  return page(c,
    <Layout title={home ? s.seo_title || p.meta_title || p.headline || p.name : p.meta_title || p.headline || p.name} settings={s} cartCount={readCart(c).length} head={head} nav={c.var.navCats} pages={c.var.navPages} bare {...landingChrome(p.landing_json)}
      description={p.meta_description || p.short_desc || undefined} ogImage={new URL((!p.image && ctm?.share) || imageUrl(p.image), publicUrl(c)).toString()}>
      <Landing p={p} variants={variants} settings={s} form={form} cfg={cfg} siblings={siblings} home={home}
        reviews={reviewsOn(c) && cfg.rv_landing === "1" && (p.rating_count ?? 0) > 0 ? <ReviewsBlock reviews={await productReviews(c.env.DB, p.id, reviewLimit(cfg))} avg={p.rating_avg ?? 0} count={p.rating_count ?? 0} slug={p.slug} cfg={cfg} /> : undefined} closed={!c.var.shopState.accepting ? ordersClosedMessage(s.contact_phone || "") : soldOut(p) ? SOLD_OUT_MSG : undefined} />
    </Layout>,
    status,
  );
}

/** লিংক বদলানো হলে পুরনো লিংক থেকে নতুনটায় (query সহ) */
async function slugMoved(c: Ctx, prefix: "/p/" | "/product/") {
  const to = await redirectedSlug(c.env.DB, c.req.param("slug") ?? "");
  if (!to) return notFound(c);
  const u = new URL(c.req.url);
  return c.redirect(`${prefix}${encodeURIComponent(to)}${u.search}`, 301);
}

shop.get("/p/:slug", async (c) => {
  // কয়েকটা পণ্যের কাস্টম সাইটে পণ্যের লিংক সরাসরি /slug (যেমন /semiz-4-piece-combo-offer)
  if (customMetaOf(c.var.settings)?.catalog || oldUrls(c.var.settings)) return toPermalink(c);
  const p = await activeProductBySlug(c.env.DB, c.req.param("slug"));
  if (!p) return slugMoved(c, "/p/");
  return renderLanding(c, p);
});

/* ---------- পণ্যের বিস্তারিত পেজ ---------- */
async function renderProduct(c: Ctx, p: Product, error?: string) {
  const s = c.var.settings;
  const cfg = themeConfig(s);
  const variants = variantsForSale(p, await productVariants(c.env.DB, p.id));
  // ছবি: পণ্যের মূল ছবি + পণ্যের গ্যালারি + ল্যান্ডিং পেজের গ্যালারির ছবি (থাকলে)
  const images = [p.image, ...parseGallery(p.gallery_json), ...(parseLanding(p.landing_json)?.sections.filter((x) => x.type === "gallery").flatMap((x) => x.data.images ?? []) ?? [])]
    .filter((k, i, a): k is string => !!k && a.indexOf(k) === i).slice(0, 10);
  const [rel, cat] = await Promise.all([
    cfg.pd_related === "1" && p.category_id
      ? c.env.DB.prepare(`${LISTING_SQL} AND p.category_id = ? AND p.id != ? ORDER BY p.sort_order, p.id LIMIT ?`).bind(p.category_id, p.id, parseInt(cfg.pd_related_count || "4", 10)).all<Product>()
      : Promise.resolve({ results: [] as Product[] }),
    p.category_id ? c.env.DB.prepare("SELECT c.id, c.name, u.id AS parent_id, u.name AS parent_name FROM categories c LEFT JOIN categories u ON u.id = c.parent_id WHERE c.id = ?").bind(p.category_id).first<{ id: number; name: string; parent_id: number | null; parent_name: string | null }>() : Promise.resolve(null),
  ]);
  const head = pixel(c, [{ name: "ViewContent", id: newEventId("vc"), params: { ...productData(c, [p]), content_name: p.name } }]);
  return page(c,
    <Layout title={p.meta_title || p.name} settings={s} cartCount={readCart(c).length} head={head} nav={c.var.navCats} pages={c.var.navPages} bare
      description={p.meta_description || p.short_desc || undefined} ogImage={new URL(imageUrl(p.image), publicUrl(c)).toString()}>
      <ProductPage p={p} images={images} variants={variants} s={s} cfg={cfg} related={rel.results} category={cat} error={error}
        reviews={reviewsOn(c) && cfg.rv_show !== "0" ? <ReviewsBlock reviews={await productReviews(c.env.DB, p.id, reviewLimit(cfg))} avg={p.rating_avg ?? 0} count={p.rating_count ?? 0} slug={p.slug} cfg={cfg} /> : undefined}
        closed={!c.var.shopState.accepting ? ordersClosedMessage(s.contact_phone || "") : soldOut(p) ? SOLD_OUT_MSG : undefined} />
    </Layout>,
    error ? 422 : 200,
  );
}

shop.get("/product/:slug", async (c) => {
  const p = await activeProductBySlug(c.env.DB, c.req.param("slug"));
  if (customMetaOf(c.var.settings)?.catalog || oldUrls(c.var.settings)) return toPermalink(c);
  if (!p) return slugMoved(c, "/product/");
  return renderProduct(c, p, c.req.query("need") === "variant" ? "সাইজ/রং বাছাই করুন" : undefined);
});

/* ---------- ক্যাটাগরি আর সার্চ ---------- */
const ORDER_SQL: Record<string, string> = { "": "p.sort_order, p.id", new: "p.id DESC", price_asc: "p.price, p.id", price_desc: "p.price DESC, p.id", name: "p.name, p.id" };
const sortKey = (v: unknown) => (typeof v === "string" && v in SORTS ? v : "");
const LISTING_SQL = "SELECT p.*, (SELECT COUNT(*) FROM product_variants v WHERE v.product_id = p.id AND v.active = 1) AS variant_count FROM products p WHERE p.is_active = 1";

/** দামের ফিল্টার আর পাতা ভাগ */
function listParams(c: Ctx) {
  const cfg = themeConfig(c.var.settings);
  const per = [24, 48, 96].includes(toInt(cfg.list_per_page)) ? toInt(cfg.list_per_page) : 24;
  const min = Math.max(0, toInt(c.req.query("min")));
  const max = Math.max(0, toInt(c.req.query("max")));
  const pageNo = Math.max(1, toInt(c.req.query("page"), 1));
  const where = `${min ? " AND p.price >= " + min : ""}${max ? " AND p.price <= " + max : ""}`;
  return { per, min, max, pageNo, where, offset: (pageNo - 1) * per };
}

async function renderCategory(c: Ctx, find: (x: Category) => boolean) {
  const all = (await c.env.DB.prepare("SELECT id, name, sort_order, parent_id, title, image, description, slug, meta_title, meta_description FROM categories ORDER BY sort_order, id").all<Category>()).results;
  const cat = all.find(find);
  if (!cat) return notFound(c);
  const parent = cat.parent_id ? all.find((x) => x.id === cat.parent_id) ?? null : null;
  // উপরের ক্যাটাগরিতে তার সাব-ক্যাটাগরির পণ্যও দেখায়
  const ids = parent ? [cat.id] : withChildren(all, cat.id);
  const ph = ids.map(() => "?").join(",");
  const sort = sortKey(c.req.query("sort"));
  const lp = listParams(c);
  const [rows, cnt, used] = await c.env.DB.batch([
    c.env.DB.prepare(`${LISTING_SQL} AND p.category_id IN (${ph})${lp.where} ORDER BY ${ORDER_SQL[sort]} LIMIT ? OFFSET ?`).bind(...ids, lp.per, lp.offset),
    c.env.DB.prepare(`SELECT COUNT(*) n FROM products p WHERE p.is_active = 1 AND p.category_id IN (${ph})${lp.where}`).bind(...ids),
    c.env.DB.prepare("SELECT DISTINCT category_id id FROM products WHERE is_active = 1 AND category_id IS NOT NULL"),
  ]);
  const results = rows!.results as Product[];
  const total = (cnt!.results[0] as { n: number }).n;
  const withProducts = new Set((used!.results as { id: number }[]).map((r) => r.id));
  const top = parent ?? cat;
  // পণ্য আছে এমন সাব-ক্যাটাগরিগুলো (সাব-ক্যাটাগরির পেজে তার ভাইবোনেরা)
  const subcats = all.filter((x) => x.parent_id === top.id && withProducts.has(x.id)).map((x) => ({ id: x.id, name: x.name, image: x.image }));
  const s = c.var.settings;
  const heading = cat.title || cat.name;
  const Custom = customThemeOf(s)?.Listing;
  const desc = cat.description ? sanitizeHtml(cat.description) : "";
  return page(c,
    <Layout title={cat.meta_title || `${heading} — ${s.site_name || ""}`} settings={s} cartCount={readCart(c).length} head={pixel(c)} nav={c.var.navCats} pages={c.var.navPages}
      description={cat.meta_description || (cat.description ? desc.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160) : "") || undefined}
      ogImage={cat.image ? new URL(imageUrl(cat.image), publicUrl(c)).toString() : undefined}>
      {Custom && !subcats.length
        ? <Custom title={heading} products={results} nav={c.var.navCats ?? []} activeId={top.id} cartCount={readCart(c).length} pageNo={lp.pageNo} pages={Math.ceil(total / lp.per)} image={cat.image} description={desc} />
        : <ListingPage title={heading} products={results} nav={c.var.navCats ?? []} activeId={top.id} cfg={themeConfig(s)} sort={sort} total={total} lp={lp}
          parent={parent ? { id: parent.id, name: parent.name } : null} subcats={subcats} subActive={parent ? cat.id : undefined}
          image={cat.image} description={desc} />}
    </Layout>,
  );
}
shop.get("/c/:id{[0-9]+}", async (c) => {
  if (oldUrls(c.var.settings)) {
    const slug = (await categorySlugs(c.env.DB)).get(String(toInt(c.req.param("id"))));
    return slug ? c.redirect(`/categories/${encodeURIComponent(slug)}${new URL(c.req.url).search}`, 301) : notFound(c);
  }
  return renderCategory(c, (x) => x.id === toInt(c.req.param("id")));
});

/* ---------- পুরনো সাইটের লিংক (meta.urls) — অন্য দোকানে next() → ৪০৪ ---------- */
shop.get("/products/:slug", async (c, next) => {
  if (!oldUrls(c.var.settings)) return next();
  const slug = c.req.param("slug");
  const p = await activeProductBySlug(c.env.DB, slug);
  if (p) return renderLanding(c, p);
  // অক্ষর বড়-ছোট হয়ে গেলে বা লিংক বদলানো হলে ঠিক লিংকে
  const to = (await c.env.DB.prepare("SELECT slug FROM products WHERE lower(slug) = lower(?) AND is_active = 1").bind(slug).first<{ slug: string }>())?.slug
    ?? (await redirectedSlug(c.env.DB, slug));
  return to ? c.redirect(`/products/${encodeURIComponent(to)}${new URL(c.req.url).search}`, 301) : notFound(c);
});
shop.get("/products", async (c, next) => {
  if (!oldUrls(c.var.settings)) return next();
  const s = c.var.settings;
  const sort = sortKey(c.req.query("sort"));
  const lp = listParams(c);
  const [rows, cnt] = await c.env.DB.batch([
    c.env.DB.prepare(`${LISTING_SQL}${lp.where} ORDER BY ${ORDER_SQL[sort]} LIMIT ? OFFSET ?`).bind(lp.per, lp.offset),
    c.env.DB.prepare(`SELECT COUNT(*) n FROM products p WHERE p.is_active = 1${lp.where}`),
  ]);
  const total = (cnt!.results[0] as { n: number }).n;
  const Custom = customThemeOf(s)?.Listing;
  return page(c,
    <Layout title={`সব পণ্য — ${s.site_name || ""}`} settings={s} cartCount={readCart(c).length} head={pixel(c)} nav={c.var.navCats} pages={c.var.navPages}>
      {Custom
        ? <Custom title="সব দোলনা" products={rows!.results as Product[]} nav={c.var.navCats ?? []} cartCount={readCart(c).length} pageNo={lp.pageNo} pages={Math.ceil(total / lp.per)} />
        : <ListingPage title="সব পণ্য" products={rows!.results as Product[]} nav={c.var.navCats ?? []} cfg={themeConfig(s)} sort={sort} total={total} lp={lp} />}
    </Layout>,
  );
});
shop.get("/categories/:slug", async (c, next) => {
  if (!oldUrls(c.var.settings)) return next();
  const slug = c.req.param("slug");
  const hit = [...(await categorySlugs(c.env.DB)).values()].find((x) => x.toLowerCase() === slug.toLowerCase());
  if (hit && hit !== slug) return c.redirect(`/categories/${encodeURIComponent(hit)}${new URL(c.req.url).search}`, 301);
  return renderCategory(c, (x) => categorySlug(x) === slug);
});
shop.get("/categories", async (c, next) => {
  if (!oldUrls(c.var.settings)) return next();
  const s = c.var.settings;
  const sections = await homeSections(c.env.DB);
  return page(c,
    <Layout title={`ক্যাটাগরি — ${s.site_name || ""}`} settings={s} cartCount={readCart(c).length} head={pixel(c)} nav={c.var.navCats} pages={c.var.navPages}>
      <div class="wrap px-page"><h1 class="page-title">ক্যাটাগরি</h1>
        <div class="ou-cats">{sections.map((x) => (
          <a href={`/c/${x.category.id}`} class="ou-cat">
            <img src={imageUrl(x.category.image || x.products[0]?.image || null)} alt="" width="400" height="400" loading="lazy" />
            <b>{x.category.name}</b><small>{bn(x.products.length)}টা পণ্য</small>
          </a>
        ))}</div>
      </div>
    </Layout>,
  );
});
shop.get("/pages/:slug", (c, next) => {
  if (!oldUrls(c.var.settings)) return next();
  const slug = c.req.param("slug");
  return slug !== slug.toLowerCase() ? c.redirect(`/pages/${encodeURIComponent(slug.toLowerCase())}${new URL(c.req.url).search}`, 301) : renderPage(c);
});
shop.get("/blogs", (c, next) => (oldUrls(c.var.settings) ? renderBlog(c) : next()));
shop.get("/blogs/:slug{[a-z0-9-]+}", (c, next) => (oldUrls(c.var.settings) ? renderPost(c) : next()));
/** আগের সাইটের বাকি ঠিকানা */
shop.get("/order-tracking", (c, next) => (oldUrls(c.var.settings) ? renderTrack(c) : next()));
shop.get("/user/*", (c, next) => (oldUrls(c.var.settings) ? c.redirect("/track", 302) : next())); // ক্রেতার লগইন নেই — নিজের অর্ডার দেখার পাতা
/** আমাদের /page, /blog → পুরনো ধাঁচে (মাঝের ধাপ লিংকটা নিজেই বদলে দেয়) */
const toOld = (c: Ctx) => { const u = new URL(c.req.url); return c.redirect(u.pathname + u.search, 301); };

shop.get("/search", async (c) => {
  const q = str(c.req.query("q"), 60);
  const sort = sortKey(c.req.query("sort"));
  const lp = listParams(c);
  let results: Product[] = [];
  let total = 0;
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
    const cond = `(p.name LIKE ? ESCAPE '\\' OR p.headline LIKE ? ESCAPE '\\')${lp.where}`;
    const [rows, cnt] = await c.env.DB.batch([
      c.env.DB.prepare(`${LISTING_SQL} AND ${cond} ORDER BY ${ORDER_SQL[sort]} LIMIT ? OFFSET ?`).bind(like, like, lp.per, lp.offset),
      c.env.DB.prepare(`SELECT COUNT(*) n FROM products p WHERE p.is_active = 1 AND ${cond}`).bind(like, like),
    ]);
    results = rows!.results as Product[];
    total = (cnt!.results[0] as { n: number }).n;
  }
  const s = c.var.settings;
  return page(c,
    <Layout title={q ? `"${q}" খোঁজার ফল` : "পণ্য খুঁজুন"} settings={s} cartCount={readCart(c).length} head={pixel(c)} nav={c.var.navCats} pages={c.var.navPages} q={q}>
      <ListingPage title={q ? `"${q}" খোঁজার ফল` : "পণ্য খুঁজুন"} products={results} q={q} nav={c.var.navCats ?? []} cfg={themeConfig(s)} sort={sort} total={total} lp={lp} />
    </Layout>,
  );
});

/* ---------- অর্ডার ট্র্যাকিং (অর্ডার নম্বর + মোবাইল নম্বর মিললে) ---------- */
shop.get("/track", (c) => (oldUrls(c.var.settings) ? toOld(c) : renderTrack(c)));
async function renderTrack(c: Ctx) {
  const s = c.var.settings;
  const no = str(c.req.query("order"), 30).toUpperCase();
  const phone = normalizePhone(str(c.req.query("phone"), 20));
  let result: Awaited<ReturnType<typeof getOrderByNo>> = null;
  let error = "";
  if (no || c.req.query("phone")) {
    if (!(await hitRateLimit(c.env.DB, `track:${clientIp(c)}`, 20, 600))) error = "অনেকবার চেষ্টা করেছেন, কিছুক্ষণ পরে আবার চেষ্টা করুন।";
    else {
      const data = no ? await getOrderByNo(c.env.DB, no) : null;
      if (data && phone && data.order.phone === phone) result = data;
      else error = "এই অর্ডার নম্বর আর মোবাইল নম্বরে কোনো অর্ডার পাওয়া যায়নি।";
    }
  }
  c.header("X-Robots-Tag", "noindex");
  return page(c,
    <Layout title="অর্ডার ট্র্যাক করুন" settings={s} cartCount={readCart(c).length} nav={c.var.navCats} pages={c.var.navPages}>
      <TrackPage s={s} order={result} error={error} values={{ order: no, phone: str(c.req.query("phone"), 20) }} />
    </Layout>,
  );
}

/* ---------- নিজের পেজ (আমাদের সম্পর্কে, রিটার্ন নীতি...) ---------- */
shop.get("/page/:slug", (c) => (oldUrls(c.var.settings) ? toOld(c) : renderPage(c)));
async function renderPage(c: Ctx) {
  const pg = await c.env.DB.prepare("SELECT title, content, kind, slug FROM pages WHERE slug = ? AND is_active = 1").bind(str(c.req.param("slug"), 80)).first<{ title: string; content: string; kind: string; slug: string }>();
  if (!pg) return notFound(c);
  if (pg.kind === "post") return c.redirect(`/blog/${pg.slug}`, 301);
  const s = c.var.settings;
  // এডিটরের উপশিরোনাম h3; পেজের h1-এর পরেই h3 এলে ধাপ লাফ দেয় (Lighthouse heading-order), তাই h2 না থাকলে h3-ই h2 হয়, চেহারা একই
  const body = sanitizeHtml(pg.content);
  const lift = /<h3[\s>]/i.test(body) && !/<h2[\s>]/i.test(body);
  return page(c,
    <Layout title={`${pg.title} — ${s.site_name || ""}`} settings={s} cartCount={readCart(c).length} head={pixel(c)} nav={c.var.navCats} pages={c.var.navPages}>
      <div class="wrap narrow px-page"><h1 class="page-title">{pg.title}</h1><div class={lift ? "details h3-look" : "details"} dangerouslySetInnerHTML={{ __html: lift ? body.replace(/<(\/?)h3(?=[\s>])/gi, "<$1h2") : body }} /></div>
    </Layout>,
  );
}

/* ---------- দোকানের ব্লগ (ধাপ ৮) ---------- */
type PostRow = { title: string; slug: string; excerpt: string | null; image: string | null; content: string; created_at: string };
shop.get("/blog", (c) => (oldUrls(c.var.settings) ? toOld(c) : renderBlog(c)));
async function renderBlog(c: Ctx) {
  const { results } = await c.env.DB.prepare("SELECT title, slug, excerpt, image, content, created_at FROM pages WHERE kind = 'post' AND is_active = 1 ORDER BY created_at DESC, id DESC LIMIT 60").all<PostRow>();
  const s = c.var.settings;
  return page(c,
    <Layout title={`ব্লগ — ${s.site_name || ""}`} settings={s} cartCount={readCart(c).length} head={pixel(c)} nav={c.var.navCats} pages={c.var.navPages}>
      <div class="wrap px-page"><h1 class="page-title">ব্লগ</h1>
        {results.length === 0 ? <p class="muted">এখনো কোনো লেখা নেই।</p> : (
          <div class="blog-grid">{results.map((p) => (
            <a class="blog-card" href={`/blog/${p.slug}`}>
              {p.image && <img src={p.image} alt="" loading="lazy" />}
              <div><h2>{p.title}</h2><p>{p.excerpt || plainExcerpt(p.content)}</p><small>{dateBn(p.created_at)}</small></div>
            </a>
          ))}</div>
        )}
      </div>
    </Layout>,
  );
}
shop.get("/blog/:slug{[a-z0-9-]+}", (c) => (oldUrls(c.var.settings) ? toOld(c) : renderPost(c)));
async function renderPost(c: Ctx) {
  const pg = await c.env.DB.prepare("SELECT title, slug, excerpt, image, content, created_at FROM pages WHERE slug = ? AND kind = 'post' AND is_active = 1").bind(c.req.param("slug")).first<PostRow>();
  if (!pg) return notFound(c);
  const s = c.var.settings;
  const desc = pg.excerpt || plainExcerpt(pg.content);
  const head = <>{pixel(c)}<meta name="description" content={desc} /><meta property="og:title" content={pg.title} /><meta property="og:description" content={desc} />{pg.image && <meta property="og:image" content={pg.image} />}</>;
  return page(c,
    <Layout title={`${pg.title} — ${s.site_name || ""}`} settings={s} cartCount={readCart(c).length} head={head} nav={c.var.navCats} pages={c.var.navPages}>
      <article class="wrap narrow px-page blog-post">
        <p class="muted"><a href="/blog">← ব্লগ</a> · {dateBn(pg.created_at)}</p>
        <h1 class="page-title">{pg.title}</h1>
        {pg.image && <img class="blog-cover" src={pg.image} alt="" />}
        <div class="details" dangerouslySetInnerHTML={{ __html: sanitizeHtml(pg.content) }} />
        <p><a class="btn btn-primary" href="/">পণ্য দেখুন →</a></p>
      </article>
    </Layout>,
  );
}
const plainExcerpt = (h: string) => { const t = h.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); return t.length > 160 ? t.slice(0, 157) + "…" : t; };

/* কাস্টমারের ইনভয়েস ডাউনলোড (অর্ডার নম্বর + মোবাইল মিললে) */
shop.get("/track/invoice", async (c) => {
  const no = str(c.req.query("order"), 30).toUpperCase();
  const phone = normalizePhone(str(c.req.query("phone"), 20));
  if (!(await hitRateLimit(c.env.DB, `track:${clientIp(c)}`, 20, 600))) return c.text("অনেকবার চেষ্টা করেছেন, কিছুক্ষণ পরে আবার চেষ্টা করুন।", 429);
  const data = no ? await getOrderByNo(c.env.DB, no) : null;
  if (!data || !phone || data.order.phone !== phone) return notFound(c);
  c.header("X-Robots-Tag", "noindex");
  return page(c, <InvoicePage list={[data]} s={c.var.settings} size="a4" />);
});

/* ---------- কার্ট ---------- */
shop.post("/cart/add", async (c) => {
  const body = await c.req.parseBody();
  const id = toInt(body.product_id);
  const variantId = toInt(body.variant_id) || null;
  const [product] = await cartLines(c.env.DB, [{ productId: id, variantId }]);
  if (!product) {
    const exists = await activeProductsByIds(c.env.DB, [id]);
    if (exists[0]) {
      // ভ্যারিয়েন্ট বাছাই করা দরকার — পণ্যের পেজে ফেরত
      const back = `/product/${exists[0].slug}?need=variant#buy`;
      return wantsJson(c)
        ? c.json({ ok: false, message: "সাইজ/রং বাছাই করুন", redirect: back }, 422)
        : c.redirect(back, 303);
    }
    return wantsJson(c) ? c.json({ ok: false, message: "পণ্যটি পাওয়া যায়নি" }, 404) : c.redirect("/cart", 303);
  }
  const max = maxQty(c.var.settings);
  const qty = Math.min(max, Math.max(1, toInt(body.qty, 1)));
  // এখনই কিনুন: কার্টে রেখে সরাসরি চেকআউটে
  if (body.buy_now) {
    const already = readCartEntries(c).some((e) => e.productId === id);
    upsertCart(c, id, product.variant_id ?? null, qty, max);
    if (!already) trackServer(c, "AddToCart", newEventId("atc"), { ...productData(c, [{ ...product, qty }]), content_name: product.name });
    return c.redirect("/checkout", 303);
  }
  const result = addToCart(c, id, product.variant_id ?? null, qty, max);
  const before = readCartEntries(c).reduce((n, e) => n + (e.qty ?? 1), 0);
  const prevQty = readCartEntries(c).find((e) => e.productId === id)?.qty ?? 0;
  const count = result === "max" ? before : before - prevQty + Math.min(max, prevQty + qty);
  let eventId: string | null = null;
  const fbParams = { ...productData(c, [{ ...product, qty }]), content_name: product.name };
  if (result !== "max") {
    eventId = newEventId("atc");
    trackServer(c, "AddToCart", eventId, fbParams);
  }
  if (wantsJson(c)) {
    return c.json({
      ok: result !== "max",
      message: result === "added" ? "কার্টে যোগ হয়েছে" : result === "more" ? "কার্টে পরিমাণ বাড়ানো হয়েছে" : `এই পণ্য একবারে সর্বোচ্চ ${bn(max)}টা নেওয়া যায়`,
      count,
      event_id: eventId,
      fb_params: fbParams,
    });
  }
  return c.redirect(typeof body.back === "string" && body.back === "/checkout" ? "/checkout" : "/cart", 303);
});

/** কার্ট/চেকআউটে পরিমাণ বদলানো (+/−) */
shop.post("/cart/qty", async (c) => {
  const body = await c.req.parseBody();
  const max = maxQty(c.var.settings);
  const q = setCartQty(c, toInt(body.product_id), toInt(body.qty, 1), max);
  const back = body.back === "/checkout" ? "/checkout" : "/cart";
  if (!wantsJson(c)) return c.redirect(back, 303);
  if (q === null) return c.json({ ok: false, message: "পণ্যটি কার্টে নেই" }, 404);
  // নতুন হিসাব
  const entries = readCartEntries(c).map((e) => (e.productId === toInt(body.product_id) ? { ...e, qty: q } : e));
  const lines = await shopCartLines(c, entries);
  const line = lines.find((l) => l.id === toInt(body.product_id));
  return c.json({ ok: true, qty: q, max, line_total: line ? line.price * q : 0, subtotal: linesSubtotal(lines), count: entries.reduce((n, e) => n + (e.qty ?? 1), 0) });
});

shop.post("/cart/remove", async (c) => {
  const body = await c.req.parseBody();
  const id = toInt(body.product_id);
  removeFromCart(c, id);
  if (wantsJson(c)) {
    const entries = readCartEntries(c).filter((e) => e.productId !== id);
    const lines = await shopCartLines(c, entries);
    return c.json({ ok: true, subtotal: linesSubtotal(lines), count: entries.reduce((n, e) => n + (e.qty ?? 1), 0), empty: lines.length === 0 });
  }
  return c.redirect(body.back === "/checkout" ? "/checkout" : "/cart", 303);
});

shop.get("/cart", async (c) => {
  const products = await shopCartLines(c);
  const s = c.var.settings;
  return page(c,
    <Layout title="কার্ট" settings={s} cartCount={products.reduce((n, p) => n + (p.qty ?? 1), 0)} head={pixel(c)} nav={c.var.navCats} pages={c.var.navPages}>
      <CartPage products={products} max={maxQty(s)} />
    </Layout>,
  );
});

function renderCheckout(c: Ctx, products: Product[], form?: FormState, status: 200 | 422 | 429 | 403 = 200) {
  const s = c.var.settings;
  const head = pixel(c, [{ name: "InitiateCheckout", id: newEventId("ic"), params: productData(c, products) }]);
  return page(c,
    <Layout title="চেকআউট" settings={s} cartCount={products.reduce((n, p) => n + (p.qty ?? 1), 0)} head={head} nav={c.var.navCats} pages={c.var.navPages} bare>
      <CheckoutPage products={products} settings={s} form={form} max={maxQty(s)} closed={c.var.shopState.accepting ? undefined : ordersClosedMessage(s.contact_phone || "")} />
    </Layout>,
    status,
  );
}

shop.get("/checkout", async (c) => {
  const products = await shopCartLines(c);
  if (!products.length) return c.redirect("/cart", 303);
  return renderCheckout(c, products);
});

/* ---------- অর্ডার সাবমিট ---------- */
shop.post("/order", async (c) => {
  const body = await c.req.parseBody();
  const source = body.source === "cart" ? "cart" : "landing";
  const values: Record<string, string> = {
    name: str(body.name, 100),
    phone: str(body.phone, 30),
    address: str(body.address, 500),
    area: str(body.area, 10),
    note: str(body.note, 300),
    variant_id: str(body.variant_id, 12),
    coupon: normalizeCode(body.coupon),
    email: str(body.email, 120),
    pay_method: str(body.pay_method, 10), pay_trx: str(body.pay_trx, 24), pay_sender: str(body.pay_sender, 20),
    cf1: str(body.cf1, 200), cf2: str(body.cf2, 200), cf3: str(body.cf3, 200),
  };

  // কোন পণ্য: ল্যান্ডিং থেকে হলে শুধু ওই পণ্য, চেকআউট থেকে হলে কার্টের সব (ডুপ্লিকেট বাদ)
  // কার্টের লাইন: ল্যান্ডিং থেকে হলে শুধু ওই পণ্য (+ বাছাই করা ভ্যারিয়েন্ট); একই পণ্য দুবার নয়
  const entries = source === "cart"
    ? readCartEntries(c)
    : toInt(body.product_id) > 0 ? [{ productId: toInt(body.product_id), variantId: toInt(body.variant_id) || null }] : [];
  const products = await shopCartLines(c, entries);

  const fail = async (form: FormState, status: 422 | 429 | 403 = 422) => {
    if (source === "landing") {
      const p = (await c.env.DB.prepare("SELECT * FROM products WHERE id = ? AND is_active = 1").bind(toInt(body.product_id)).first<Product>());
      if (!p) return c.redirect("/", 303);
      return renderLanding(c, p, { ...form, values }, status);
    }
    if (!products.length) return c.redirect("/cart", 303);
    return renderCheckout(c, products, { ...form, values }, status);
  };

  // ০. rate limit: একই IP থেকে মিনিটে সর্বোচ্চ ৫ বার অর্ডার সাবমিট
  if (!(await hitRateLimit(c.env.DB, `order:${clientIp(c)}`, ORDER_RATE_LIMIT.max, ORDER_RATE_LIMIT.windowSec))) {
    return fail({ alert: "অনেকবার চেষ্টা করা হয়েছে। এক মিনিট পরে আবার চেষ্টা করুন।" }, 429);
  }

  if (!products.length) {
    if (source === "landing" && toInt(body.product_id) > 0) {
      const [lp] = await activeProductsByIds(c.env.DB, [toInt(body.product_id)]);
      if (lp && soldOut(lp)) return fail({ alert: SOLD_OUT_MSG });
      const vs = await productVariants(c.env.DB, toInt(body.product_id), true);
      if (vs.length) {
        const chosen = vs.find((x) => x.id === toInt(body.variant_id));
        return chosen ? fail({ alert: `দুঃখিত, "${chosen.label}" এখন স্টকে নেই — অন্যটা বাছাই করুন।` }) : fail({ errors: { variant: "সাইজ/রং বাছাই করুন" } });
      }
    }
    return fail({ alert: source === "cart" && entries.length ? "কার্টের পণ্যগুলো এখন স্টকে নেই।" : "অর্ডারের জন্য কোনো পণ্য পাওয়া যায়নি।" });
  }
  // স্টক: কার্টের কিছু পণ্য শেষ হয়ে গেছে, বা চাওয়া পরিমাণ নেই
  if (source === "cart" && products.length < entries.length) {
    return fail({ alert: "কার্টের কিছু পণ্য এখন স্টকে নেই — কার্ট দেখে আবার চেষ্টা করুন।" });
  }
  const short = products.find((l) => l.stock_left != null && (l.qty ?? 1) > l.stock_left);
  if (short) {
    return fail({ alert: `দুঃখিত, "${short.name}${short.variant_label ? ` (${short.variant_label})` : ""}" মাত্র ${bn(short.stock_left!)}টা আছে — পরিমাণ কমিয়ে দিন।` });
  }

  // ডেমো দোকানে অর্ডার হয় না
  if (c.var.settings.demo_mode === "1") {
    return fail({ alert: "এটা ডেমো দোকান — এখানে অর্ডার নেওয়া হয় না। এই ডিজাইনে নিজের দোকান খুলতে উপরের লিংকে যান।" }, 403);
  }

  // দোকানের বিলিং বকেয়া বা স্থগিত থাকলে অনলাইনে অর্ডার বন্ধ
  if (!c.var.shopState.accepting) return fail({ alert: ordersClosedMessage(c.var.settings.contact_phone || "") }, 403);

  // সর্বনিম্ন অর্ডার (দোকানের সেটিংস)
  const minOrder = minOrderAmount(c.var.settings);
  if (minOrder && linesSubtotal(products) < minOrder) {
    return fail({ alert: `সর্বনিম্ন ${minOrder} টাকার অর্ডার করতে হবে।` });
  }

  // ১. ইনপুট যাচাই (ফোন নম্বর নরমালাইজসহ)
  const v = validateOrderInput(values);
  // চেকআউটের বাড়তি ঘর (দোকানের সেটিংস অনুযায়ী)
  const st = c.var.settings;
  const extraErrors: Record<string, string> = {};
  if (st.checkout_email === "required" && !values.email) extraErrors.email = "ইমেইল লিখুন";
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) extraErrors.email = "সঠিক ইমেইল লিখুন";
  const extras: [string, string][] = [];
  for (const n of [1, 2, 3]) {
    const label = (st[`cf${n}_label`] || "").trim();
    if (!label) continue;
    if (st[`cf${n}_req`] === "1" && !values[`cf${n}`]) extraErrors[`cf${n}`] = `${label} লিখুন`;
    if (values[`cf${n}`]) extras.push([label, values[`cf${n}`]!]);
  }
  if (!v.ok || Object.keys(extraErrors).length) return fail({ errors: { ...(v.ok ? {} : v.errors), ...extraErrors } });
  values.phone = v.phone;

  const s = c.var.settings;
  const deviceId = c.var.deviceId ?? null;
  const deviceIds = uniqueStrings([deviceId, str(body.did_ls, 64)]);

  // ২. একই নম্বর/ডিভাইস থেকে একসাথে দুইবার সাবমিট আটকানো
  const locks = await acquireOrderLocks(c.env.DB, v.phone, deviceIds);
  if (!locks) return fail({ alert: "আপনার অর্ডারটি প্রসেস হচ্ছে, অনুগ্রহ করে কয়েক সেকেন্ড অপেক্ষা করুন।" }, 429);

  try {
    // ৩. ব্ল্যাকলিস্ট আর পেন্ডিং অর্ডার চেক
    const guard = await checkOrderGuards(c.env.DB, v.phone, deviceIds, s, products.map((l) => l.id));
    if (!guard.ok) {
      // আটকানো অর্ডার হারায় না: কারণসহ "অসম্পূর্ণ অর্ডার" তালিকায় যায়, দোকানদার কল করে চাইলে অর্ডার বানাতে পারে
      if (s.demo_mode !== "1") {
        await saveDraft(c.env.DB, {
          phone: v.phone,
          name: values.name || "",
          address: values.address || "",
          area: v.area,
          source,
          items: products.map((l) => ({ productId: l.id, variantId: l.variant_id ?? null, qty: l.qty ?? 1 })),
          subtotal: linesSubtotal(products),
          deviceId,
          sourceUrl: (c.req.header("referer") || "").slice(0, 500),
          blockReason: guard.reason,
        }).catch((e) => { console.error("blocked draft", e); });
      }
      return fail({ alert: guard.message, contact: guardConfig(s).buttons ? { phone: s.contact_phone || "", whatsapp: s.whatsapp || "" } : undefined }, 403);
    }

    // ৪. কুপন (থাকলে) — সার্ভারে যাচাই
    const subtotal = linesSubtotal(products);
    const delivery = deliveryCharge(s, v.area, subtotal, allFreeDelivery(products));
    let coupon: { id: number; code: string; discount: number } | null = null;
    if (values.coupon) {
      const cc = await checkCoupon(c.env.DB, values.coupon, subtotal, delivery, v.phone);
      if (!cc.ok) return fail({ errors: { coupon: cc.message } });
      coupon = { id: cc.coupon.id, code: cc.coupon.code, discount: cc.discount };
    }

    // ৪খ. অগ্রিম পেমেন্ট (দোকানের সেটিং অনুযায়ী — সব অর্ডারে, ঢাকার বাইরে, বা ঝুঁকির ক্রেতার কাছে)
    let advance: { amount: number; method: string; trx: string; sender: string | null } | null = null;
    const advCfg = advanceConfig(s);
    if (advCfg.on) {
      const total = subtotal + delivery - (coupon?.discount ?? 0);
      const amount = advanceAmount(s, total, delivery);
      let risky = false;
      if (advCfg.who === "risky") {
        // কুরিয়ারের রেকর্ড শুধু আগে খোঁজা থাকলে (ক্যাশ) — অর্ডার দিতে ক্রেতাকে অপেক্ষা করাতে হয় না
        const [own, shared, cached] = await Promise.all([ownRecords(c.env.DB, [v.phone]), sharedRecords(c.env.PLATFORM_DB, s, c.env.SHOP_ID, [v.phone]), cachedCourierRecords(c.env.DB, [v.phone])]);
        const r = riskOf(own[v.phone], shared[v.phone], cached[v.phone]);
        risky = r.level === "bad" || r.level === "warn";
      }
      const need = needsAdvance(s, v.area, risky, amount);
      const trx = normalizeTrx(values.pay_trx);
      if (values.pay_trx && !trx) return fail({ errors: { pay_trx: "সঠিক Transaction ID লিখুন (ইংরেজি অক্ষর আর সংখ্যা)" }, needAdvance: need });
      if (need && !trx) {
        return fail({ alert: risky ? `এই নম্বরে আগের অর্ডারে সমস্যা ছিল, তাই অর্ডার নিশ্চিত করতে ${taka(amount)} অগ্রিম পাঠাতে হবে।` : `অর্ডার নিশ্চিত করতে ${taka(amount)} অগ্রিম পাঠিয়ে Transaction ID দিন।`, errors: { pay_trx: "Transaction ID লিখুন" }, needAdvance: true });
      }
      if (trx) {
        if (await c.env.DB.prepare("SELECT 1 FROM orders WHERE pay_trx = ?").bind(trx).first()) {
          return fail({ errors: { pay_trx: "এই Transaction ID আগেই ব্যবহার হয়েছে" }, needAdvance: true });
        }
        const method = payMethods(s).some((m) => m.key === values.pay_method) ? values.pay_method! : payMethods(s)[0]!.key;
        advance = { amount: amount > 0 ? amount : delivery, method, trx, sender: normalizePhone(values.pay_sender) };
      }
    }

    // ৫. অর্ডার সেভ
    const order = await createOrder(c.env.DB, {
      name: values.name!,
      phone: v.phone,
      address: values.address!,
      area: v.area,
      note: values.note!,
      deliveryCharge: delivery,
      deviceId,
      ip: clientIp(c),
      city: (() => { try { return decodeURIComponent(c.req.header("x-fshop-city") || "") || null; } catch { return null; } })(),
      userAgent: (c.req.header("user-agent") || "").slice(0, 500),
      fbp: c.var.fbp ?? null,
      fbc: c.var.fbc ?? null,
      sourceUrl: (c.req.header("referer") || publicUrl(c)).slice(0, 1000),
      src: orderSrc(c.req.header("referer"), c.var.src ?? null),
      clickId: clickIdFromUrl(c.req.header("referer")) ?? c.var.clickId ?? null,
      couponId: coupon?.id ?? null,
      couponCode: coupon?.code ?? null,
      discount: coupon?.discount ?? 0,
      email: st.checkout_email !== "off" ? values.email || null : null,
      extras,
      prefix: orderPrefix(st),
      advance,
      spam: { held: spamOn(st), fp: cleanFp(body.fp), fillMs: cleanFillMs(body.ft) },
    }, products);

    const total = subtotal + delivery - (coupon?.discount ?? 0);
    await markConverted(c.env.DB, v.phone, order.id);

    // অর্ডার "নতুন" তালিকায় এলে যা যা হয়: Lead, (গার্ড বন্ধ থাকলে) Purchase, ফোনে নোটিফিকেশন, প্যানেলে পপআপ
    // Lead: সার্ভার থেকে (রেসপন্সের পরে), ব্রাউজার ধন্যবাদ পেজে — দুই জায়গায় একই event_id
    // Purchase: গার্ড চালু (ডিফল্ট) থাকলে এখানে যায় না — শুধু দোকানদার কনফার্ম করলে।
    const announce = async (reportP?: Promise<CourierSummary | { error: string } | null>) => {
      trackServer(c, "Lead", `lead_${order.order_no}`, { ...productData(c, products), value: total });
      const jobs: Promise<unknown>[] = [];
      if (!purchaseGuardOn(st)) jobs.push(sendPurchase(c.env.DB, order.id, st, { atOrder: true }).catch((e) => { console.error("purchase at order", e); }));
      jobs.push(pushToShop(c.env.DB, c.env.PLATFORM_DB, {
        title: `নতুন অর্ডার ${order.order_no}`,
        body: `৳${total.toLocaleString("en-IN")} · ${values.name} · ${products.map((x) => x.name).join(", ").slice(0, 80)}`,
        url: `/admin/orders/${order.id}`,
        tag: order.order_no,
      }).catch(() => 0));
      jobs.push(liveOrder(c.env, order.id, "order_new"));
      // নতুন অর্ডারের খবর দোকানদারের ইমেইলে (সেটিংসে ঠিকানা থাকলে)
      if (orderEmailTargets(st.order_email).length) jobs.push((async () => {
        const items = (await c.env.DB.prepare("SELECT product_name, variant_label, qty, price FROM order_items WHERE order_id = ? ORDER BY id").bind(order.id)
          .all<{ product_name: string; variant_label: string | null; qty: number; price: number }>()).results ?? [];
        // কুরিয়ার রেকর্ড আসা পর্যন্ত অপেক্ষা (সর্বোচ্চ ৮ সেকেন্ড) — null মানে কুরিয়ার চাবি বসানো নেই
        const rep = reportP ? await withTimeout(reportP.catch((e) => ({ error: String(e) })), 8000, { error: "সময় শেষ" }) : undefined;
        const own = (await ownRecords(c.env.DB, [v.phone], order.id).catch(() => ({} as Record<string, never>)))[v.phone] ?? null;
        await sendOrderEmail(c.env, st, {
          orderNo: order.order_no, name: values.name || "", phone: v.phone, address: values.address || "", area: areaLabel(v.area, oneArea(st)),
          items: items.map((i) => ({ name: i.product_name, variant: i.variant_label, qty: i.qty, price: i.price })),
          total, subtotal, delivery, discount: coupon?.discount ?? 0, note: values.note || null,
          courier: rep === null ? "off" : rep, own, adminUrl: `${new URL(c.req.url).origin}/admin/orders/${order.id}`,
        });
      })().catch((e) => { console.error("order email", e); }));
      // অটো কল (চালু থাকলে): কাজ সাজিয়ে দোকানের alarm ঠিক করা
      jobs.push((async () => {
        if (st.call_on !== "1") return;
        if (await enqueueOrderCall(c.env.DB, st, await platformSettings(c.env.PLATFORM_DB), order.id, v.phone)) await c.env.REMINDERS?.schedule();
      })().catch((e) => { console.error("auto call enqueue", e); }));
      await Promise.all(jobs);
    };
    // কুরিয়ারে ক্রেতার রেকর্ড — অর্ডারে একবার খুঁজে সেভ (রেসপন্সের পরে, ক্রেতাকে অপেক্ষা করাতে হয় না)
    const courierReport = async (): Promise<CourierSummary | { error: string } | null> => {
      if (st.demo_mode === "1") return null;
      const plat = platformCourierKeys(await platformSettings(c.env.PLATFORM_DB));
      if (!courierRecordReady(st, plat)) return null;
      return orderCourierReport(c.env.DB, st, plat, order.id, v.phone);
    };

    let job: Promise<unknown>;
    if (spamOn(st)) {
      // স্প্যাম ফিল্টার: কাস্টমার সাথে সাথে "সফল" দেখে, যাচাই পেছনে
      job = (async () => {
        const local = await localSignals(c.env.DB, {
          orderId: order.id, phone: v.phone, deviceIds, fp: cleanFp(body.fp), ip: clientIp(c) || null,
          fillMs: body.ft === undefined ? undefined : cleanFillMs(body.ft), name: values.name || "", address: values.address || "", paid: !!advance,
        });
        const report = await withTimeout(courierReport().catch((e) => ({ error: String(e) })), 8000, { error: "সময় শেষ" });
        const [own, shared] = await Promise.all([ownRecords(c.env.DB, [v.phone], order.id), sharedRecords(c.env.PLATFORM_DB, st, c.env.SHOP_ID, [v.phone])]);
        const signals = [...local, ...recordSignals(own[v.phone], shared[v.phone], report)];
        const d = decide(spamLevel(st), signals);
        if (!(await saveDecision(c.env.DB, order.id, d.spam, d.score, signals))) return; // এর মধ্যে দোকানদার নিজে কিছু করেছেন
        if (d.spam) await spamDailyNotice(c);
        else await announce(Promise.resolve(report));
      })().catch(async (e) => {
        // যাচাইয়ে সমস্যা হলে অর্ডার আটকে রাখা হয় না — নতুন তালিকায়
        console.error("spam screen", e);
        const r = await c.env.DB.prepare("UPDATE orders SET spam = 0, spam_reasons = ? WHERE id = ? AND spam = 2")
          .bind(JSON.stringify([{ k: "unchecked", w: 0, t: "যাচাই শেষ হয়নি" }]), order.id).run().catch(() => null);
        if (r?.meta.changes) await announce().catch(() => {});
      });
    } else {
      const rp = courierReport().catch((e) => { console.error("courier report at order", e); return { error: String(e) }; });
      job = Promise.all([rp, announce(rp)]);
    }
    try { c.executionCtx.waitUntil(job); } catch { await job; }
    if (source === "cart") clearCart(c);
    setCookie(c, "lo", order.order_no, { path: "/", httpOnly: true, sameSite: "Lax", secure: isHttps(c), maxAge: 60 * 60 * 24 });
    return c.redirect("/thanks", 303);
  } finally {
    await releaseOrderLocks(c.env.DB, locks);
  }
});

/* ---------- কুপন যাচাই (ফর্মে "প্রয়োগ" চাপলে) ---------- */
shop.post("/coupon/check", async (c) => {
  if (!(await hitRateLimit(c.env.DB, `coupon:${clientIp(c)}`, 20, 60))) {
    return c.json({ ok: false, message: "অনেকবার চেষ্টা হয়েছে, একটু পরে চেষ্টা করুন" }, 429);
  }
  const body = await c.req.parseBody();
  const source = body.source === "cart" ? "cart" : "landing";
  const entries = source === "cart" ? readCartEntries(c) : [{ productId: toInt(body.product_id), variantId: toInt(body.variant_id) || null }];
  let lines = await shopCartLines(c, entries);
  if (!lines.length && source === "landing") {
    // ভ্যারিয়েন্ট এখনো বাছাই হয়নি — মূল দামে হিসাব
    lines = await activeProductsByIds(c.env.DB, [toInt(body.product_id)]);
  }
  const subtotal = linesSubtotal(lines);
  const delivery = deliveryCharge(c.var.settings, body.area === "outside" ? "outside" : "inside", subtotal, allFreeDelivery(lines));
  const r = await checkCoupon(c.env.DB, String(body.coupon ?? ""), subtotal, delivery);
  if (!r.ok) return c.json({ ok: false, message: r.message });
  const cp = r.coupon;
  return c.json({ ok: true, message: r.message, code: cp.code, type: cp.type, value: cp.value, max_discount: cp.max_discount, min_order: cp.min_order, discount: r.discount });
});

/* ---------- অসম্পূর্ণ অর্ডার: সঠিক নম্বর লিখে অর্ডার না করলে ---------- */
shop.post("/t/draft", async (c) => {
  const s = c.var.settings;
  if (s.incomplete_capture === "0" || s.demo_mode === "1") return c.body(null, 204);
  if (!(await hitRateLimit(c.env.DB, `draft:${clientIp(c)}`, 20, 60))) return c.body(null, 204);
  const b = await c.req.parseBody();
  const phone = normalizePhone(str(b.phone, 20));
  if (!phone) return c.body(null, 204);
  const source = b.source === "cart" ? "cart" : "landing";
  const entries = source === "cart"
    ? readCartEntries(c)
    : toInt(b.product_id) > 0 ? [{ productId: toInt(b.product_id), variantId: toInt(b.variant_id) || null }] : [];
  const lines = await shopCartLines(c, entries);
  if (!lines.length) return c.body(null, 204);
  // এই মাত্র অর্ডার করেছে বা ব্লক করা নম্বর — তালিকায় তোলার দরকার নেই
  const skip = await c.env.DB.prepare(
    `SELECT 1 FROM orders WHERE phone = ? AND created_at > datetime('now', '-30 minutes')
     UNION ALL SELECT 1 FROM blacklist_entries WHERE type = 'phone' AND value = ? LIMIT 1`,
  ).bind(phone, phone).first();
  if (skip) return c.body(null, 204);
  await saveDraft(c.env.DB, {
    phone,
    name: str(b.name, 100),
    address: str(b.address, 300),
    area: b.area === "inside" || b.area === "outside" ? b.area : "",
    source,
    items: lines.map((l) => ({ productId: l.id, variantId: l.variant_id ?? null, qty: l.qty ?? 1 })),
    subtotal: linesSubtotal(lines),
    deviceId: c.var.deviceId ?? null,
    sourceUrl: (c.req.header("referer") || "").slice(0, 500),
  });
  return c.body(null, 204);
});

/* ---------- InitiateCheckout: ল্যান্ডিং ফর্মে প্রথম ফোকাস ---------- */
shop.post("/t/ic", async (c) => {
  const body = await c.req.parseBody();
  const eventId = str(body.event_id, 80);
  if (!/^ic_[A-Za-z0-9-]{8,64}$/.test(eventId)) return c.body(null, 204);
  if (!(await hitRateLimit(c.env.DB, `track:${clientIp(c)}`, 30, 60))) return c.body(null, 204);
  const [p] = await activeProductsByIds(c.env.DB, [toInt(body.product_id)]);
  if (p) trackServer(c, "InitiateCheckout", eventId, productData(c, [p]));
  return c.body(null, 204);
});

/* ---------- দোকানদারের প্যানেল ফোনের অ্যাপের মতো (PWA) ---------- */
shop.get("/admin-manifest.webmanifest", (c) => {
  const name = c.var.settings.site_name || "দোকান";
  return c.json({
    name: `${name} — অ্যাডমিন`, short_name: name.slice(0, 12), start_url: "/admin", scope: "/admin", display: "standalone",
    background_color: "#ffffff", theme_color: "#0f766e", lang: "bn",
    icons: [{ src: "/icons/app-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/app-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }],
  }, 200, { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" });
});

const ADMIN_SW = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || "নতুন অর্ডার", { body: d.body || "", tag: d.tag || undefined, icon: "/icons/app-192.png", badge: "/icons/app-192.png", data: { url: d.url || "/admin/orders" }, renotify: true }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/admin/orders";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const w of list) { if (w.url.indexOf("/admin") >= 0 && "focus" in w) { w.navigate(url); return w.focus(); } }
    return self.clients.openWindow(url);
  }));
});`;
shop.get("/admin-sw.js", (c) => c.body(ADMIN_SW, 200, { "Content-Type": "text/javascript; charset=utf-8", "Service-Worker-Allowed": "/admin", "Cache-Control": "no-cache" }));

/* ---------- রিভিউ: শুধু যে কিনেছে (অর্ডার নম্বর + মোবাইল) ---------- */
const REVIEW_IMG: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const reviewsOn = (c: Ctx) => c.var.settings.reviews_enabled !== "0";
const reviewLimit = (cfg: Record<string, string>) => Math.min(20, Math.max(1, parseInt(cfg.rv_count || "20", 10) || 20));

async function renderReview(c: Ctx, f: ReviewFormState, status: 200 | 422 | 429 = 200) {
  const s = c.var.settings;
  return page(c,
    <Layout title="রিভিউ দিন" settings={s} cartCount={readCart(c).length} head={pixel(c)} nav={c.var.navCats} pages={c.var.navPages}>
      <ReviewPage f={f} />
    </Layout>, status);
}

shop.get("/review", async (c) => {
  if (!reviewsOn(c)) return notFound(c);
  const orderNo = str(c.req.query("o"), 30).toUpperCase();
  const phone = normalizePhone(str(c.req.query("p"), 20));
  if (!orderNo || !phone) return renderReview(c, { orderNo, phone: c.req.query("p") ?? "" });
  if (!(await hitRateLimit(c.env.DB, `review:${clientIp(c)}`, 30, 3600))) return renderReview(c, { orderNo, error: "অনেকবার চেষ্টা হয়েছে, পরে আবার চেষ্টা করুন" }, 429);
  const r = await reviewableOrder(c.env.DB, orderNo, phone);
  if ("error" in r) return renderReview(c, { orderNo, phone, error: r.error }, 422);
  return renderReview(c, { orderNo, phone, order: r.order, items: r.items });
});

shop.post("/review", async (c) => {
  if (!reviewsOn(c)) return notFound(c);
  if (!(await hitRateLimit(c.env.DB, `review-post:${clientIp(c)}`, 10, 3600))) return renderReview(c, { error: "অনেকবার চেষ্টা হয়েছে, পরে আবার চেষ্টা করুন" }, 429);
  const b = await c.req.parseBody();
  const orderNo = str(b.o, 30).toUpperCase();
  const phone = normalizePhone(str(b.p, 20));
  if (!phone) return renderReview(c, { orderNo, error: "সঠিক মোবাইল নম্বর দিন" }, 422);
  const r = await reviewableOrder(c.env.DB, orderNo, phone);
  if ("error" in r) return renderReview(c, { orderNo, phone, error: r.error }, 422);
  const values = { product_id: str(b.product_id, 10), rating: str(b.rating, 1), body: str(b.body, 1000), name: str(b.name, 60) };
  const again = (error: string) => renderReview(c, { orderNo, phone, order: r.order, items: r.items, values, error }, 422);
  const item = r.items.find((i) => i.product_id === toInt(values.product_id));
  const rating = toInt(values.rating);
  if (!item) return again("পণ্য বাছাই করুন");
  if (item.done) return again("এই পণ্যের রিভিউ আগেই দেওয়া হয়েছে");
  if (rating < 1 || rating > 5) return again("তারা বাছাই করুন");
  if (!values.name) return again("আপনার নাম লিখুন");
  let image: string | null = null;
  const file = b.image;
  if (file instanceof File && file.size > 0) {
    const ext = REVIEW_IMG[file.type];
    if (!ext) return again("ছবি JPG, PNG বা WebP হতে হবে");
    if (file.size > 2 * 1024 * 1024) return again("ছবি ২ MB-এর কম হতে হবে");
    image = `rv/${crypto.randomUUID()}.${ext}`;
    await c.env.IMAGES.put(imageStorageKey(c.env.SHOP_ID, image), await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  }
  await c.env.DB.prepare("INSERT OR IGNORE INTO reviews (product_id, order_id, name, rating, body, image) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(item.product_id, r.order.id, values.name, rating, values.body || null, image).run();
  item.done = 1;
  return renderReview(c, { orderNo, phone, done: true, items: r.items });
});

/* ---------- ক্যাটালগ ফিড (Facebook / Google) ---------- */
async function feedResponse(c: Ctx, kind: "xml" | "csv") {
  const s = c.var.settings;
  if (!feedOn(s)) return c.text("ফিড বন্ধ আছে", 404);
  const origin = publicOrigin(c);
  const { items } = await feedItems(c.env.DB, s, origin);
  const body = kind === "xml" ? toRss(items, s, origin) : toFeedCsv(items);
  return c.body(body, 200, {
    "Content-Type": kind === "xml" ? "application/xml; charset=utf-8" : "text/csv; charset=utf-8",
    "Cache-Control": "public, max-age=1800",
    "X-Robots-Tag": "noindex",
  });
}
shop.get("/feed.xml", (c) => feedResponse(c, "xml"));
shop.get("/feed.csv", (c) => feedResponse(c, "csv"));

/* ---------- সার্চ ইঞ্জিন: robots.txt আর sitemap.xml ---------- */
shop.get("/robots.txt", (c) => {
  const origin = publicOrigin(c);
  const body = c.var.settings.seo_noindex === "1"
    ? "User-agent: *\nDisallow: /\n"
    : `User-agent: *\nDisallow: /admin\nDisallow: /cart\nDisallow: /checkout\nDisallow: /thanks\nSitemap: ${origin}/sitemap.xml\n`;
  return c.text(body, 200, { "Cache-Control": "public, max-age=3600" });
});

shop.get("/sitemap.xml", async (c) => {
  const origin = publicOrigin(c);
  const { results } = await c.env.DB.prepare("SELECT slug, updated_at FROM products WHERE is_active = 1 ORDER BY id DESC LIMIT 5000").all<{ slug: string; updated_at: string }>();
  // পাইকারি সাইটে পণ্যের পেজ /product/…, আর ক্যাটাগরির পেজও Google-এ
  const b2b = isWholesale(c.var.settings);
  const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const pg = (await c.env.DB.prepare("SELECT slug, kind FROM pages WHERE is_active = 1 LIMIT 500").all<{ slug: string; kind: string }>()).results;
  // কাস্টম "catalog" সাইটে পণ্যের আসল ঠিকানা /slug (/p/slug সেখানে ৩০১); পাইকারি (b2b) দোকানে /product/slug
  const prodBase = productBase(c.var.settings);
  const old = oldUrls(c.var.settings);
  const cats = old ? [...(await categorySlugs(c.env.DB)).values()] : [];
  const urls = [`<url><loc>${esc(origin)}/</loc></url>`, ...results.map((p) => `<url><loc>${esc(`${origin}${prodBase}${encodeURIComponent(p.slug)}`)}</loc><lastmod>${p.updated_at.slice(0, 10)}</lastmod></url>`),
    ...(b2b ? (await navCategories(c.env.DB)).map((x) => `<url><loc>${esc(origin)}/c/${x.id}</loc></url>`) : []),
    ...(old ? ["/products", "/categories", ...cats.map((x) => `/categories/${encodeURIComponent(x)}`)].map((x) => `<url><loc>${esc(origin + x)}</loc></url>`) : []),
    ...(pg.some((x) => x.kind === "post") ? [`<url><loc>${esc(origin)}/${old ? "blogs" : "blog"}</loc></url>`] : []),
    ...pg.map((x) => `<url><loc>${esc(`${origin}/${x.kind === "post" ? "blog" : "page"}${old ? "s" : ""}/${x.slug}`)}</loc></url>`)];
  return c.body(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`, 200,
    { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" });
});

/* ---------- ধন্যবাদ ---------- */
shop.get("/thanks", async (c) => {
  const no = getCookie(c, "lo");
  const data = no ? await getOrderByNo(c.env.DB, no) : null;
  if (!data) return c.redirect("/", 303);
  const s = c.var.settings;
  const o = data.order;
  // স্প্যাম তালিকার অর্ডারে Facebook-এ কিছু যায় না (যাচাই চলার সময় Purchase-ও না)
  const guardOff = !purchaseGuardOn(s) && !o.spam;
  const skus = await trackIds(c.env.DB, s, data.items.map((i) => i.product_id));
  const pid = (i: { id: number; product_id?: number | null }) => skus.get(i.product_id ?? 0) ?? String(i.product_id ?? i.id);
  const head = o.spam === 1 ? pixel(c) : pixel(c, [...(guardOff ? [{
    name: "Purchase",
    id: `purchase_${o.order_no}`,
    once: true,
    serverAlreadySent: true,
    params: {
      content_type: "product",
      content_ids: data.items.map(pid),
      contents: data.items.map((i) => ({ id: pid(i), quantity: i.qty || 1, item_price: i.price })),
      num_items: data.items.reduce((n, i) => n + (i.qty || 1), 0),
      value: o.total,
      currency: "BDT",
      order_id: o.order_no,
    },
  }] : []), {
    name: "Lead",
    id: `lead_${o.order_no}`,
    once: true,
    serverAlreadySent: true,
    params: {
      content_type: "product",
      content_ids: data.items.map(pid),
      contents: data.items.map((i) => ({ id: pid(i), quantity: i.qty || 1, item_price: i.price })),
      num_items: data.items.reduce((n, i) => n + (i.qty || 1), 0),
      value: o.total,
      currency: "BDT",
    },
  }]);
  const CustomThanks = customThemeOf(s)?.Thanks;
  let images: Record<number, string | null> | undefined;
  const others = CustomThanks && oldUrls(s) ? (await c.env.DB.prepare("SELECT * FROM products WHERE is_active = 1 ORDER BY sort_order, id LIMIT 24").all<Product>()).results : undefined;
  if (CustomThanks) {
    const ids = [...new Set(data.items.map((i) => i.product_id).filter((x): x is number => !!x))].slice(0, 20);
    images = {};
    if (ids.length) {
      const rows = await c.env.DB.prepare(`SELECT id, image FROM products WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all<{ id: number; image: string | null }>();
      for (const r of rows.results ?? []) images[r.id] = r.image;
    }
  }
  // Google Ads কনভার্সন — ধন্যবাদ পাতায়, স্প্যাম ছাড়া সব অর্ডারে। Purchase গার্ড শুধু Facebook-এর জন্য
  // (Facebook-এ কনফার্মের পরে সার্ভার থেকে যায়; Google-এ সার্ভার থেকে পাঠানোর ব্যবস্থা নেই, তাই গার্ড চালু থাকলেও এখানেই পাঠাতে হয়)।
  // অর্ডার নম্বর (transaction_id) দিয়ে Google নিজেই ডুপ্লিকেট বাদ দেয়।
  // Enhanced conversions: ক্রেতার ফোন (আর ইমেইল থাকলে) SHA-256 করে — ক্লিকের চিহ্ন হারালেও Google মেলাতে পারে।
  // আসল নম্বর পাতায় যায় না, শুধু হ্যাশ। Google Ads-এ "Enhanced conversions" চালু (শর্তে রাজি) থাকলে কাজে লাগে।
  let aw = null;
  if (!o.spam && GADS_RE.test(s.gads_id || "") && GADS_LABEL_RE.test(s.gads_label || "")) {
    const ud: Record<string, string> = {};
    const ph = normalizePhone(o.phone || "");
    if (ph) ud.sha256_phone_number = await sha256Hex(`+880${ph.slice(1)}`);
    const em = (o.email || "").trim().toLowerCase();
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) ud.sha256_email_address = await sha256Hex(em);
    const conv = JSON.stringify({ send_to: `${s.gads_id}/${s.gads_label}`, value: o.total, currency: "BDT", transaction_id: o.order_no }).replace(/</g, "\\u003c");
    const set = Object.keys(ud).length ? `gtag('set','user_data',${JSON.stringify(ud)});` : "";
    aw = <script dangerouslySetInnerHTML={{ __html: `if(window.gtag){${set}gtag('event','conversion',${conv});}` }} />;
  }
  return page(c,
    <Layout title="ধন্যবাদ" settings={s} cartCount={readCart(c).length} head={<>{head}{aw}</>} nav={c.var.navCats} pages={c.var.navPages}>
      {CustomThanks ? <CustomThanks order={data.order} items={data.items} settings={s} images={images} others={others} /> : <ThanksPage order={data.order} items={data.items} settings={s} />}
    </Layout>,
  );
});

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
}

/** স্প্যামে অর্ডার গেলে দোকানদারের ফোনে দিনে একবার মনে করিয়ে দেওয়া (প্রথম স্প্যামের সময়) */
async function spamDailyNotice(c: Ctx) {
  const day = new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10);
  const row = await c.env.DB.prepare("SELECT value FROM settings WHERE key = 'spam_notice_day'").first<{ value: string }>();
  if (row?.value === day) return;
  await saveSettings(c.env.DB, { spam_notice_day: day });
  const n = await spamCount(c.env.DB);
  await pushToShop(c.env.DB, c.env.PLATFORM_DB, {
    title: "স্প্যামে অর্ডার আছে",
    body: `সন্দেহজনক ${bn(n)}টা অর্ডার স্প্যাম তালিকায় রাখা হয়েছে। আসল কোনোটা থাকলে এক চাপে নতুনে ফেরাতে পারবেন।`,
    url: "/admin/orders?status=spam",
    tag: "spam-daily",
  }).catch(() => 0);
}

export const ordersClosedMessage = (contact: string) =>
  `দুঃখিত, এই মুহূর্তে অনলাইনে অর্ডার নেওয়া বন্ধ আছে। অর্ডার করতে কল করুন: ${contact}`;

export function notFound(c: Ctx) {
  const s = c.var.settings;
  return page(c, <Layout title="পাওয়া যায়নি" settings={s} nav={c.var.navCats} pages={c.var.navPages}><NotFoundPage /></Layout>, 404);
}

function uniqueStrings(list: (string | null | undefined)[]): string[] {
  const out: string[] = [];
  for (const v of list) if (isUuid(v) && !out.includes(v.toLowerCase())) out.push(v.toLowerCase());
  return out;
}

/** কাস্টম "catalog" সাইটে /p/slug আর /product/slug → /slug; পুরনো লিংকের সাইটে → /products/slug (৩০১, query সহ) */
function toPermalink(c: Ctx) {
  const u = new URL(c.req.url);
  return c.redirect(`${productBase(c.var.settings)}${encodeURIComponent(c.req.param("slug") ?? "")}${u.search}`, 301);
}

/**
 * কাস্টম "catalog" সাইটে পণ্যের পেজ সরাসরি সাইটের নামের পরে: sitename.com/semiz-4-piece-combo-offer।
 * সবার শেষে রাখা — আগের কোনো রুটে না মিললে তবেই; অন্য দোকানে বা পণ্য না পেলে পরের ধাপে (৪০৪) যায়।
 */
shop.get("/:slug{[a-z0-9][a-z0-9-]{0,99}}", async (c, next) => {
  if (!customMetaOf(c.var.settings)?.catalog) return next();
  const slug = c.req.param("slug");
  const p = await activeProductBySlug(c.env.DB, slug);
  if (p) return renderLanding(c, p);
  const to = await redirectedSlug(c.env.DB, slug);
  if (to) return c.redirect(`/${encodeURIComponent(to)}${new URL(c.req.url).search}`, 301);
  return next();
});
