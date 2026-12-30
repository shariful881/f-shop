import type { WorkerEnv } from "./worker-env";
import { clearShopCache, resolveHost, type ShopRow } from "./platform/resolve";
import { runDomainRenewals } from "./platform/domain-sale";
import { porkbunFromEnv } from "./platform/porkbun";
import { cfFromEnv, checkPendingDomains } from "./platform/domains";
import { computeState, endTrial, platformSettings, runDailyBilling, trialExpired } from "./platform/billing";
import { platformApp, unknownHostPage } from "./platform/app";
import { INTERNAL_HEADERS } from "./shop/shop-do";
import { refreshShopStorage } from "./platform/usage";
import { r2Cron } from "./platform/r2";
import { runShopCleanup } from "./platform/cleanup";
import { demoImagePath } from "./shop/lib/format";

export { ShopDO } from "./shop/shop-do";
export { SupportHub } from "./support-hub";

/**
 * সব রিকোয়েস্ট প্রথমে এখানে আসে। ডোমেইন দেখে ঠিক করে:
 * প্ল্যাটফর্ম (সাইনআপ/সুপার অ্যাডমিন) নাকি কোনো দোকান — দোকান হলে সেই দোকানের নিজস্ব Durable Object-এ পাঠায়।
 */
/**
 * নিরাপত্তা (security/step-5): বাইরে থেকে আসা proxy হেডার লাইভে মানা হয় না।
 * Codespaces-এর proxy-র জন্য (DEV_MODE=1) এগুলো রাখা হয়; লাইভে Cloudflare-ই আসল host আর IP দেয়
 * (url.host, cf-connecting-ip) — কেউ X-Forwarded-Host বদলে লিংক, ফিড, sitemap বা CSRF যাচাই ঘোরাতে পারে না।
 */
export const PROXY_HEADERS = ["x-forwarded-host", "x-forwarded-proto", "x-forwarded-for", "x-real-ip"];
export function stripProxyHeaders(request: Request, dev: boolean): Request {
  if (dev || !PROXY_HEADERS.some((h) => request.headers.has(h))) return request;
  const headers = new Headers(request.headers);
  for (const h of PROXY_HEADERS) headers.delete(h);
  return new Request(request, { headers });
}

export default {
  async fetch(incoming: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const request = stripProxyHeaders(incoming, env.DEV_MODE === "1");
    const url = new URL(request.url);

    // http → https (sellxbd.com আর তার সাবডোমেইন): একই পেজের দুই ঠিকানা যেন Google-এ না থাকে।
    // নিজের ডোমেইনের দোকান বাদ — তাদের SSL তৈরি হতে সময় লাগতে পারে।
    if (url.protocol === "http:" && env.DEV_MODE !== "1" && env.PLATFORM_DOMAIN
      && (url.hostname === env.PLATFORM_DOMAIN || url.hostname.endsWith(`.${env.PLATFORM_DOMAIN}`))) {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }

    // লোকাল/Codespaces: ?shop=slug দিয়ে যেকোনো দোকান খোলা (লাইভে বন্ধ)
    if (env.DEV_MODE === "1" && url.searchParams.has("shop")) {
      const slug = (url.searchParams.get("shop") || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
      url.searchParams.delete("shop");
      const headers = new Headers({ location: url.pathname + url.search });
      headers.append("set-cookie", slug ? `dev_shop=${slug}; Path=/; SameSite=Lax` : "dev_shop=; Path=/; Max-Age=0");
      return new Response(null, { status: 302, headers });
    }

    let host = url.hostname;
    if (env.DEV_MODE === "1") {
      const devShop = /(?:^|;\s*)dev_shop=([a-z0-9-]+)/.exec(request.headers.get("cookie") || "")?.[1];
      // dev_shop কুকি থাকলে সেই দোকান, না থাকলে localhost/Codespaces-এর ঠিকানায় প্ল্যাটফর্ম
      if (devShop) host = `${devShop}.${env.PLATFORM_DOMAIN}`;
      else if (/^(localhost|127\.0\.0\.1)$|\.app\.github\.dev$/.test(host)) host = env.PLATFORM_DOMAIN;
    }

    const target = await resolveHost(env, host);
    if (target.kind === "platform") return platformApp.fetch(request, env, ctx);
    if (target.kind === "unknown") return unknownHostPage();

    let shop = target.shop;

    // নিজের ডোমেইন চালু থাকলে slug.sellxbd.com-এর পাবলিক পেজ → নিজের ডোমেইনে (একই পেজের দুই ঠিকানা থাকে না)
    const moved = customDomainRedirect(env, host, url, request, shop);
    if (moved) return moved;

    // ট্রায়ালের সময় শেষ হলে এখনই চালু করা (দৈনিক cron-এর অপেক্ষা না করে)
    if (trialExpired(shop)) {
      await endTrial(env.PLATFORM_DB, shop.id, await platformSettings(env.PLATFORM_DB));
      clearShopCache();
      const again = await resolveHost(env, host);
      if (again.kind === "shop") shop = again.shop;
    }

    // পণ্যের ছবি: আগে Cloudflare-এর edge cache, না পেলে দোকানের ডাটাবেস থেকে এনে cache-এ রাখা
    if (url.pathname.startsWith("/img/") && request.method === "GET") {
      return serveImage(env, shop, request, ctx);
    }

    let res = await forwardToShop(env, shop, request);
    // দোকান বললে (যেমন যাচাই শেষ) দোকানের তথ্যের cache মুছে দেওয়া — নতুন অবস্থা সাথে সাথে
    if (res.headers.has("x-fshop-clear-cache")) {
      clearShopCache();
      res = new Response(res.body, res);
      res.headers.delete("x-fshop-clear-cache");
    }
    return withR2Images(env, shop, request, res);
  },

  /** প্রতিদিন একবার: ট্রায়াল শেষ, মাসিক চার্জ */
  async scheduled(event: ScheduledController, env: WorkerEnv, ctx: ExecutionContext) {
    if (event.cron === "17 0 * * *") {
      ctx.waitUntil(runDailyBilling(env.PLATFORM_DB).then((r) => console.log("daily billing", r)).then(() => markCron(env, "cron_daily_at")));
      // ডোমেইন বিক্রি: নেমসার্ভার আবার চেষ্টা, মেয়াদের সতর্কবার্তা, ব্যালেন্স থেকে অটো-রিনিউ
      ctx.waitUntil(runDomainRenewals(env.PLATFORM_DB, porkbunFromEnv(env), (id, msg) => env.SHOP.getByName(id).pushNotice({ ...msg, url: msg.url ?? "/admin/domain", tag: "domain-renew" }))
        .then((r) => console.log("domain renewals", r)).catch((e) => console.error("domain renewals", e)));
    } else {
      ctx.waitUntil(checkPendingDomains(env.PLATFORM_DB, cfFromEnv(env), (id, msg) => env.SHOP.getByName(id).pushNotice(msg))
        .then((n) => console.log("domains activated", n)).then(() => markCron(env, "cron_domains_at")));
      ctx.waitUntil(refreshShopStorage(env).then((n) => console.log("storage checked", n)).catch((e) => console.error("storage refresh", e)));
      ctx.waitUntil(r2Cron(env).catch((e) => console.error("r2 cron", e)));
      ctx.waitUntil(runShopCleanup(env).then((r) => console.log("shop cleanup", r)).catch((e) => console.error("shop cleanup", e)));
    }
  },
} satisfies ExportedHandler<WorkerEnv>;

/** ক্রেতা যে পেজগুলো দেখে — শুধু এগুলোই নিজের ডোমেইনে পাঠানো হয় (অ্যাডমিন, API, পেমেন্ট, ছবি নয়) */
const PUBLIC_PAGE = /^\/(?:$|product\/|p\/|c\/|search$|page\/|blog(?:\/|$)|products(?:\/|$)|categories(?:\/|$)|pages\/|blogs(?:\/|$)|cart$|checkout$|order-tracking$|track$|review$|sitemap\.xml$|robots\.txt$|feed\.(?:xml|csv)$)/;

/**
 * slug.sellxbd.com → নিজের ডোমেইন (301)। বাদ: লোকাল, GET/HEAD ছাড়া, অ্যাডমিন লগইন থাকলে
 * (থিম এডিটরের প্রিভিউ আর "শীঘ্রই আসছে" মোডে মালিক নিজের সাব-ডোমেইনেই দোকান দেখে), ?__preview।
 * ১ ঘণ্টা cache — ডোমেইন পরে সরালে ব্রাউজার বেশিক্ষণ পুরনো ঠিকানায় যায় না।
 */
export function customDomainRedirect(env: WorkerEnv, host: string, url: URL, request: Request, shop: ShopRow): Response | null {
  const root = shop.custom_root;
  const base = (env.PLATFORM_DOMAIN || "").toLowerCase();
  if (!root || env.DEV_MODE === "1" || !base || !host.toLowerCase().endsWith(`.${base}`)) return null;
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (!PUBLIC_PAGE.test(url.pathname) || url.searchParams.has("__preview")) return null;
  if (/(?:^|;\s*)(?:__Host-)?admin_session=/.test(request.headers.get("cookie") || "")) return null;
  return new Response(null, { status: 301, headers: { location: `https://${root}${url.pathname}${url.search}`, "cache-control": "public, max-age=3600" } });
}

/** সুপার অ্যাডমিনের "সিস্টেম" কার্ডের জন্য — cron শেষ কবে চলেছে */
async function markCron(env: WorkerEnv, key: string) {
  await env.PLATFORM_DB.prepare("INSERT INTO platform_settings (key, value) VALUES (?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(key).run();
}

/**
 * দোকানের কাস্টম ডিজাইন: চালু থাকলে সেটা; সুপার অ্যাডমিনের প্রিভিউ লিংক (?__ct=<token>) হলে
 * সেই প্রজেক্টের ডিজাইন — কুকিতে মনে থাকে (১ দিন), ?__ct=off দিলে বন্ধ। প্রিভিউ শুধু সেই দোকানের প্রজেক্টের।
 */
const CT_COOKIE = "sx_ct";
async function customThemeFor(env: WorkerEnv, shop: ShopRow, request: Request): Promise<{ key: string | null; preview: boolean; cookie?: string }> {
  const url = new URL(request.url);
  const param = url.searchParams.get("__ct");
  const live = shop.custom_theme || null;
  if (param === "off") return { key: live, preview: false, cookie: `${CT_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` };
  const fromCookie = /(?:^|;\s*)sx_ct=([a-f0-9]{32})/.exec(request.headers.get("cookie") || "")?.[1];
  const token = param && /^[a-f0-9]{32}$/.test(param) ? param : fromCookie;
  if (!token) return { key: live, preview: false };
  const row = await env.PLATFORM_DB.prepare("SELECT key FROM custom_projects WHERE preview_token = ? AND shop_id = ?").bind(token, shop.id).first<{ key: string }>().catch(() => null);
  if (!row) return { key: live, preview: false, cookie: fromCookie ? `${CT_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` : undefined };
  return { key: row.key, preview: true, cookie: param ? `${CT_COOKIE}=${token}; Path=/; Max-Age=86400; HttpOnly; Secure; SameSite=Lax` : undefined };
}

export async function forwardToShop(env: WorkerEnv, shop: ShopRow, request: Request) {
  const headers = new Headers(request.headers);
  for (const h of INTERNAL_HEADERS) headers.delete(h); // বাইরে থেকে কেউ এগুলো পাঠাতে পারবে না
  headers.set("x-fshop-id", shop.id);
  headers.set("x-fshop-slug", shop.slug);
  if (shop.seed_demo) headers.set("x-fshop-seed", "1");
  // ক্রেতার আনুমানিক শহর (Cloudflare IP থেকে) — DO-তে request.cf পৌঁছায় না, তাই হেডারে
  const cf = (request as { cf?: { city?: string; region?: string } }).cf;
  const city = cf?.city || cf?.region;
  if (city && request.method === "POST") headers.set("x-fshop-city", encodeURIComponent(city.slice(0, 60)));
  // বিলিং অবস্থা: দোকান এখন অর্ডার নিতে পারবে কি না (শুধু আমাদের Worker বসায়)
  headers.set("x-fshop-state", encodeURIComponent(JSON.stringify(computeState(shop, await platformSettings(env.PLATFORM_DB)))));
  const ct = await customThemeFor(env, shop, request);
  if (ct.key) headers.set("x-fshop-theme", ct.key);
  if (ct.preview) headers.set("x-fshop-ct-preview", "1");
  const stub = env.SHOP.getByName(shop.id);
  const res = await stub.fetch(new Request(request, { headers }));
  if (!ct.preview && !ct.cookie) return res;
  const out = new Response(res.body, res);
  if (ct.cookie) out.headers.append("set-cookie", ct.cookie);
  if (ct.preview) { out.headers.set("cache-control", "no-store"); out.headers.set("x-robots-tag", "noindex, nofollow"); }
  return out;
}

/** এই দোকানের ছবি R2-র পাবলিক ঠিকানা থেকে দেখানো যায় কিনা (সব ছবি কপি হয়ে যাচাই হলে) */
export const r2Base = (env: WorkerEnv, shop: Pick<ShopRow, "id" | "images_r2">) =>
  env.IMG_BUCKET && env.IMG_PUBLIC_URL && (shop.images_r2 ?? 0) >= 1 ? `${env.IMG_PUBLIC_URL.replace(/\/+$/, "")}/shops/${shop.id}/` : null;

/** /img/… (placeholder আর সাপোর্টের ছবি বাদে) — আগে উদ্ধৃতি, বন্ধনী, ফাঁকা, কমা বা = থাকলে */
const IMG_RE = /(["'(\s,=])\/img\/(?!placeholder\.svg|support\/|home\/|demo\/)/g;

/**
 * দোকানের পাবলিক পেজের HTML-এ ছবির ঠিকানা /img/… → https://img.<domain>/shops/<id>/…
 * তাহলে ছবিতে Worker চলে না (দিনের ১,০০,০০০ রিকোয়েস্টে গোনা হয় না)। প্যানেল (/admin) আগের মতো।
 */
export async function withR2Images(env: WorkerEnv, shop: ShopRow, request: Request, res: Response): Promise<Response> {
  const base = r2Base(env, shop);
  if (!base || request.method !== "GET" || res.status !== 200) return res;
  if (new URL(request.url).pathname.startsWith("/admin")) return res;
  if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
  let html = (await res.text()).replace(IMG_RE, `$1${base}`);
  // ছবির ডোমেইনে আগেভাগে সংযোগ — প্রথম বড় ছবি (LCP) দ্রুত আসে
  if (html.includes(base)) {
    // পেজের প্রধান ছবি (fetchpriority="high") CSS-এর আগেই আনা শুরু — LCP কমে
    const lcp = /<img\b[^>]*\bfetchpriority="high"[^>]*>/.exec(html)?.[0];
    const src = lcp && /\bsrc="([^"]+)"/.exec(lcp)?.[1];
    const pre = src && src.startsWith(base) ? `<link rel="preload" as="image" href="${src}" fetchpriority="high"/>` : "";
    html = html.replace('<meta charset="utf-8"/>', `<meta charset="utf-8"/><link rel="preconnect" href="${new URL(base).origin}"/>${pre}`);
  }
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  return new Response(html, { status: res.status, statusText: res.statusText, headers });
}

async function serveImage(env: WorkerEnv, shop: ShopRow, request: Request, ctx: ExecutionContext) {
  const url = new URL(request.url);
  // ডেমোর ছবি সব দোকানে এক জায়গা থেকে (সাইটের নিজের ফাইল)
  if (url.pathname.startsWith("/img/demo/")) return Response.redirect(`${url.origin}${demoImagePath(url.pathname.slice(10))}`, 301);
  // R2-তে থাকলে সেখানে পাঠানো (পুরনো লিংক, ফিড, প্যানেলের JS) — দোকানের Durable Object জাগাতে হয় না
  const base = r2Base(env, shop);
  const key = url.pathname.slice(5);
  if (base && /^[a-z0-9/_.-]+$/i.test(key) && !key.includes("..") && !key.startsWith("support/")) {
    return new Response(null, { status: 301, headers: { location: base + key, "Cache-Control": "public, max-age=86400" } });
  }
  const cacheKey = new Request(`${url.origin}${url.pathname}`, { method: "GET" });
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const hit = cache ? await cache.match(cacheKey).catch(() => undefined) : undefined;
  if (hit) return hit;
  const res = await forwardToShop(env, shop, new Request(cacheKey.url, { method: "GET", headers: { "x-forwarded-host": url.host } }));
  if (res.ok && cache) ctx.waitUntil(cache.put(cacheKey, res.clone()).catch(() => {}));
  return res;
}
