/**
 * Dream Dolna — ২০২৭-এর নতুন চেহারা (মোঃ নমুনা দেখে রাজি, ৩১ ডিসেম্বর ২০২৬): মোবাইলে অ্যাপের মতো।
 * হোম: প্রতি ক্যাটাগরিতে একটা বড় কার্ড, কালার বোতামে ছবি আর লিংক বদলায় (public/js/app.js [data-dd-card])।
 * তালিকা: /products আর /categories/slug, সব সময় ১ কলাম (মোবাইল)। পণ্যের পেজ: পুরো দোলনার ছবি, তথ্য, অন্য কালার;
 * মোবাইলে অর্ডার ফর্ম নিচ থেকে ওঠে (#order, app.js [data-sheet]), কম্পিউটারে পেজেই থাকে।
 * ছবিতে দোলনার মাথা কাটা চলবে না: ঘর লম্বা, আর তথ্য লেখা পোস্টারের বদলে fullImage()।
 */
import { raw } from "hono/html";
import { bn, discountPercent, enNum, imageUrl, logoOnDark, taka, youtubeId } from "../../lib/format";
import { trackId } from "../../lib/old-urls";
import { parseFeatures, parseGallery, type Product } from "../../lib/products";
import { deliveryPromise, oneArea, type Settings } from "../../lib/settings";
import { fillThanks, OrderForm } from "../../views/shop";
import { StoreHeader, waHref } from "../../views/pro";
import { Icon } from "../../views/icons";
import type { CustomThemeViews, HeaderProps, HomeProps, LandingProps, ListingProps, ThanksProps } from "../types";

const tel = (n?: string) => (n || "").replace(/[^\d+]/g, "");

/* ---------- দোলনার তথ্য ---------- */
/** মাপ ধরে ছোট তথ্য; ক্যাটাগরির নাম বা লিংক থেকে চেনা */
const SIZES = {
  baby: { size: "১৮ ইঞ্চি", load: "৫০-৬০ কেজি", free: "গদি, রশি ফ্রি", ask: "ছোটদের জন্য লাগবে?" },
  chair: { size: "২৬ ইঞ্চি", load: "১৫০-২০০ কেজি", free: "২টা গদি, হুক ফ্রি", ask: "বড়দের জন্য লাগবে?" },
} as const;
const sizeOf = (name?: string | null) => (/baby|বেবি/i.test(name ?? "") ? SIZES.baby : /chair|চেয়ার/i.test(name ?? "") ? SIZES.chair : null);
const COLORS: [RegExp, string][] = [[/ব্লু|নীল/, "#1f55c4"], [/হলুদ/, "#f0c419"], [/লাল/, "#c0182b"], [/গোলাপি/, "#ee5f9b"], [/মেরুন/, "#8c1d4f"]];
const inches = (p: Product) => bn(p.name.match(/([০-৯\d]+)\s*ইঞ্চি/)?.[1] ?? "");
const colorName = (p: Product) => p.name.match(/^(.+?)\s*কালার/)?.[0] ?? p.name;
/** নামের কালার আর মাপ বাদে বাকিটা, যেমন "বেবি চেয়ার দোলনা" */
const kindName = (p: Product) => p.name.replace(/^.+?কালার\s*/, "").replace(/[০-৯\d]+\s*ইঞ্চি\s*/, "").trim() || p.name;
const isOut = (p: Product) => p.stock_status === "out" || (p.track_stock === 1 && (p.stock ?? 0) <= 0);
/** তথ্য লেখা ২৬ ইঞ্চির পোস্টারের জায়গায় মাথা থেকে ঝালর পর্যন্ত শুধু দোলনার ছবি; দোকানদার অন্য ছবি দিলে সেটাই */
const fullKey = (k: string) => k.replace(/^demo\/dreamdolna-26c-(\w+)\.jpg$/, "demo/dd-full-26-$1.jpg");
/**
 * একই ছবির হালকা রূপ (WebP, public/demo-img): আমাদের বসানো ছবিগুলো আর দোকানে তোলা ১৮ ইঞ্চির ৫টা ছবি।
 * দোকানদার নতুন ছবি দিলে চাবি বদলায়, তখন তার ছবিই যায়।
 */
const LIGHT: Record<string, string> = {
  "p/515f3983-b79b-44f2-b1dd-ef77bcb36505.webp": "dd-full-18-blue", "p/6c1560f8-e195-4226-9623-3948ce5cd750.webp": "dd-full-18-yellow",
  "p/c3ecdc80-cd1a-42b5-8936-517cc39fc321.webp": "dd-full-18-red", "p/81df3f97-4cc7-4376-840e-0e4baff138be.webp": "dd-full-18-pink",
  "p/92fb589b-25c0-4f43-b2db-d4d157d6998c.webp": "dd-full-18-maroon",
};
const lightUrl = (key: string | null | undefined, small = false) => {
  const file = LIGHT[key ?? ""] ?? key?.match(/^demo\/(d(?:d|reamdolna)-[a-z0-9-]+)\.jpg$/)?.[1];
  return file ? imageUrl(`demo/${file}${small && file.startsWith("dd-full-") ? "-s" : ""}.webp`) : imageUrl(key);
};
const fullImage = (p: Product, small = false) => lightUrl(p.image && fullKey(p.image), small);
const quick = (t?: string) => (t || "").replace(/দিন$/, "দিনে");
/** হোমে আর তালিকায় ছবির মাপ লেখা থাকে, লোড হওয়ার সময় পাতা লাফায় না */
const Swing = ({ p, first, small }: { p: Product; first?: boolean; small?: boolean }) => <img src={fullImage(p, small)} alt={p.name} width="800" height="800" {...(first ? { fetchpriority: "high" as const } : { loading: "lazy" as const, fetchpriority: "low" as const })} />;

/* ---------- হেডার: মূল হেডার + মোবাইলে ক্যাটাগরির বোতাম (মেনু না খুলেই) ---------- */
/** আমাদের আঁকা লোগো থাকলে হেডারে তার নড়া রূপ (দোলনা একটু দোলে, তারপর থামে); দোকানদার অন্য লোগো দিলে সেটাই */
const headerLogo = (s: HeaderProps["s"]) => (s.logo === "demo/dreamdolna2-logo.svg" ? { ...s, logo: "demo/dreamdolna2-anim.svg" } : s);
/** মেনুতে ক্যাটাগরির নামের নিচে এক লাইনে মাপ আর ওজন */
const menuInfo = (name: string) => { const z = sizeOf(name); return z ? `${z.size} · ${z.load}` : ""; };
/** মোবাইলের পাশের মেনু: ক্যাটাগরি, কেনাকাটা, তথ্যের পেজ, নিচে কল আর WhatsApp */
const Menu = ({ s, nav, pages = [], cartCount }: HeaderProps) => {
  const wa = waHref(s);
  const phone = tel(s.contact_phone);
  return (
    <>
      <aside class="px-drawer dd-menu" aria-label="মেনু">
        <div class="px-drawer-head">
          <a href="/" class="dd-menu-logo">{s.logo ? <img src={logoOnDark(s.logo)} alt={s.site_name || ""} height="46" loading="lazy" /> : s.site_name}</a>
          <label for="px-drawer" class="px-icon-btn" title="বন্ধ করুন"><Icon name="x" /></label>
        </div>
        {nav.length > 0 && <p class="dd-menu-h">আমাদের দোলনা</p>}
        {nav.map((c) => <a href={`/c/${c.id}`} class="dd-menu-cat"><span><b>{c.name}</b>{menuInfo(c.name) && <small>{menuInfo(c.name)}</small>}</span><Icon name="arrow-right" /></a>)}
        <p class="dd-menu-h">কেনাকাটা</p>
        <a href="/"><Icon name="store" />হোম</a>
        <a href="/cart"><Icon name="shopping-cart" />আমার কার্ট<em data-cart-count>{bn(cartCount)}</em></a>
        <a href="/track"><Icon name="truck" />অর্ডার ট্র্যাক করুন</a>
        <a href="/search"><Icon name="search" />পণ্য খুঁজুন</a>
        {pages.length > 0 && <div class="dd-menu-pages">{pages.map((pg) => <a href={pg.href ?? `/page/${pg.slug}`}>{pg.title}</a>)}</div>}
        <div class="dd-menu-foot">
          {(phone || wa) && <p>অর্ডার বা যেকোনো প্রশ্নে</p>}
          {phone && <a href={`tel:${phone}`} class="call"><Icon name="phone" />{s.contact_phone}</a>}
          {wa && <a href={wa} target="_blank" rel="noopener" class="wa"><Icon name="message-circle" />WhatsApp</a>}
        </div>
      </aside>
      <label for="px-drawer" class="px-scrim" aria-hidden="true"></label>
    </>
  );
};
/** মোবাইলে নিচের স্থির মেনু: মাঝে উঁচু কমলা বোতামে "সব দোলনা" (মোঃ নকশা ১ বেছেছেন)। অর্ডার ফর্মের পাতায় CSS লুকায় */
const Tabs = ({ s }: { s: Settings }) => {
  const wa = waHref(s), phone = tel(s.contact_phone);
  return (
    <nav class="dd-tabs" aria-label="নিচের মেনু">
      <a href="/" class="t-home">{svg('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>')}হোম</a>
      <a href="/track">{svg('<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>')}আমার অর্ডার</a>
      <a href="/products" class="t-list"><i>{svg('<path d="M12 3v3M12 6L6 13M12 6l6 7M5 13h14a7 7 0 0 1-14 0zM9 20v1.500M15 20v1.500"/>')}</i>সব দোলনা</a>
      {wa && <a href={wa} target="_blank" rel="noopener" class="t-wa">{svg(CHAT)}WhatsApp</a>}
      {phone && <a href={`tel:${phone}`}>{svg('<path d="M6 4h3.500l1.500 4.500-2 1.500a11 11 0 0 0 5 5l1.500-2 4.500 1.500V18a2 2 0 0 1-2 2A14 14 0 0 1 4 6a2 2 0 0 1 2-2z"/>')}কল</a>}
    </nav>
  );
};
const Header = (p: HeaderProps) => (
  <>
    <StoreHeader {...p} s={headerLogo(p.s)} drawer={<Menu {...p} />} />
    <Tabs s={p.s} />
  </>
);
const svg = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true">{raw(d)}</svg>;
const CHAT = '<path d="M3.500 20.500l1.400-4.600A8.500 8.500 0 1 1 8.200 19.200z"/><path d="M9 8.300c-.8 1.700.2 3.600 1.500 4.900s3.200 2.200 4.800 1.400l.2-1.500-1.900-.9-1 .9c-.9-.4-1.700-1.200-2.100-2.100l.9-1-.9-1.900z"/>';
const BACK = '<path d="M14.500 5l-7 7 7 7"/>';

/* ---------- হোম ---------- */
/** শুরুতে যে কালারটা দেখায় (নমুনায় যেমন ছিল); না থাকলে প্রথমটা */
const FIRST = ["dolna132", "dolna123"];
const HomeCard = ({ name, products, first }: { name: string; products: Product[]; first: boolean }) => {
  const list = products.filter((x) => !isOut(x));
  const all = list.length ? list : products;
  const p = all.find((x) => FIRST.includes(x.sku ?? "")) ?? all[0]!;
  const z = sizeOf(name);
  return (
    <article class="dd-card" data-dd-card>
      {/* ছবি চাপলে পুরো ক্যাটাগরি (সব কালার); "বিস্তারিত" আর "অর্ডার করুন" বাছাই করা কালারের পণ্যে */}
      <a href={p.category_id ? `/c/${p.category_id}` : `/p/${p.slug}`} class="dd-pic" aria-label={`${name}, সব কালার দেখুন`}>
        <Swing p={p} first={first} />
        {z && <b class="dd-tag">{z.size}</b>}
        {z && <span class="dd-pills"><i>{z.load}</i><i>{z.free}</i><i>রডের ফ্রেম</i></span>}
      </a>
      <div class="dd-card-in">
        <div class="dd-row"><div><small>{name}</small><h2>{kindName(p)}</h2></div><div class="dd-cost"><b data-dd-price>{taka(p.price)}</b><del data-dd-old>{p.compare_price && p.compare_price > p.price ? taka(p.compare_price) : ""}</del></div></div>
        {all.length > 1 && (
          <div class="dd-dots">
            {all.map((x) => {
              const hex = COLORS.find(([re]) => re.test(colorName(x)))?.[1];
              return <a href={`/p/${x.slug}`} class={x.id === p.id ? "on" : ""} title={colorName(x)} aria-label={colorName(x)} data-dd-pick={fullImage(x)} data-price={taka(x.price)} data-old={x.compare_price && x.compare_price > x.price ? taka(x.compare_price) : ""}><i style={hex ? `background:${hex}` : `background:center/cover url(${fullImage(x)})`}></i></a>;
            })}
            <span data-dd-name aria-live="polite">{colorName(p)}</span>
          </div>
        )}
        <div class="dd-btns"><a href={`/p/${p.slug}`} class="btn btn-outline" data-dd-link="">বিস্তারিত</a><a href={`/p/${p.slug}#order`} class="btn btn-primary" data-dd-link="#order">অর্ডার করুন</a></div>
      </div>
    </article>
  );
};
const Home = ({ s, sections }: HomeProps) => {
  const phone = tel(s.contact_phone);
  const time = s.delivery_time_outside;
  return (
    <div class="dd dd-home">
      <section class="dd-top">
        <div class="wrap">
          <h1>নিজেদের কারখানায় হাতে বোনা দোলনা</h1>
          <ul>
            <li><b>৫ বছর</b>ধরে ব্যবসায়</li>
            <li><b>আগে দেখুন</b>তারপর টাকা</li>
            <li>{time ? <><b>{quick(time)}</b>{oneArea(s) ? "সারা দেশে" : "ডেলিভারি"}</> : <><b>সারা দেশে</b>ডেলিভারি</>}</li>
          </ul>
        </div>
      </section>
      <div class="wrap dd-cards" id="products">{sections.map((x, i) => <HomeCard name={x.category.name} products={x.products} first={i === 0} />)}</div>
      <div class="wrap dd-duo">
        <section class="dd-about">
          <h2>৫ বছর ধরে আমরা শুধু দোলনাই তৈরি করি, শুধু দোলনাই বিক্রি করি</h2>
          <p>নিজেদের কারখানায় বানাই, নিজেরাই বিক্রি করি। তাই দাম আর মান, দুটোই আমাদের হাতে।</p>
          <ol>
            <li><i>১</i><span><b>রডের ফ্রেম।</b> ১৬ মিলি রডের ২টা রাউন্ড, উপরে একটা, নিচে একটা।</span></li>
            <li><i>২</i><span><b>কটন সুতা।</b> ১০০% কটন, রঙের গ্যারান্টি সহ।</span></li>
            <li><i>৩</i><span><b>হাতে বোনা।</b> প্রতিটা দোলনা কারিগর হাতে বোনেন।</span></li>
          </ol>
        </section>
        <section class="dd-how">
          <h2>অর্ডার করা খুব সহজ</h2>
          <ol>
            <li><i>১</i>নাম, নম্বর, ঠিকানা দিন</li>
            <li><i>২</i>{time ? `${quick(time)} বাসায় পৌঁছাবে` : "বাসায় পৌঁছে যাবে"}</li>
            <li><i>৩</i>দেখে পছন্দ হলে টাকা দিন</li>
          </ol>
          {phone && <a href={`tel:${phone}`} class="btn btn-outline">বুঝতে না পারলে কল করুন: {s.contact_phone}</a>}
        </section>
      </div>
    </div>
  );
};

/* ---------- সব দোলনা আর ক্যাটাগরি: মোবাইলে সব সময় ১ কলাম ---------- */
const MobileBar = ({ title, cartCount }: { title: string; cartCount: number }) => (
  <div class="dd-bar">
    <a href="/" aria-label="হোমে ফিরুন" data-dd-back>{svg(BACK)}</a>
    <b>{title}</b>
    <a href="/cart" aria-label="কার্ট"><Icon name="shopping-cart" /><em data-cart-count data-n={String(cartCount)}>{bn(cartCount)}</em></a>
  </div>
);
const Listing = ({ title, products, nav, activeId, cartCount, pageNo, pages, image, description }: ListingProps) => {
  const groups = activeId
    ? [{ name: nav.find((n) => n.id === activeId)?.name ?? title, list: products }]
    : [...nav.map((n) => ({ name: n.name, list: products.filter((p) => p.category_id === n.id) })), { name: "অন্যান্য", list: products.filter((p) => !nav.some((n) => n.id === p.category_id)) }].filter((g) => g.list.length > 0);
  let first = true;
  return (
    <div class="dd dd-list">
      <MobileBar title={title} cartCount={cartCount} />
      <h1 class="dd-list-h">{title}</h1>
      {nav.length > 1 && (
        <nav class="dd-chips" aria-label="মাপ বাছুন">
          <a href="/products" class={activeId ? "" : "on"} aria-current={activeId ? undefined : "page"}>সব</a>
          {nav.map((n) => <a href={`/c/${n.id}`} class={n.id === activeId ? "on" : ""} aria-current={n.id === activeId ? "page" : undefined}>{sizeOf(n.name)?.size ?? n.name}</a>)}
        </nav>
      )}
      {image && <div class="wrap"><img src={imageUrl(image)} alt="" class="dd-list-img" loading="lazy" /></div>}
      {groups.map((g) => {
        const z = sizeOf(g.name), same = g.list.every((p) => p.price === g.list[0]!.price), colors = g.list.every((p) => /কালার/.test(p.name));
        return (
          <section class="wrap dd-group">
            <h2>{z ? `${z.size} ${kindName(g.list[0]!)}` : g.name}</h2>
            <p>{bn(g.list.length)}টা {colors ? "কালার" : "পণ্য"}{same && g.list.length > 1 ? ", একই দাম" : ""}।{z && ` ${z.load} ওজন নেয়, ${z.free}।`}</p>
            <div class="dd-items">
              {g.list.map((p) => {
                const off = discountPercent(p.price, p.compare_price), out = isOut(p), eager = first;
                first = false;
                return (
                  <article class="dd-card">
                    <a href={`/p/${p.slug}`} class="dd-pic"><Swing p={p} first={eager} />{out ? <b class="dd-tag">স্টক শেষ</b> : off > 0 && <b class="dd-tag">{bn(off)}% ছাড়</b>}</a>
                    <div class="dd-card-in">
                      <div class="dd-row"><h3><a href={`/p/${p.slug}`}>{colorName(p)}</a></h3><div class="dd-cost">{p.compare_price && p.compare_price > p.price ? <del>{taka(p.compare_price)}</del> : null}<b>{taka(p.price)}</b></div></div>
                      <div class="dd-btns"><a href={`/p/${p.slug}`} class="btn btn-outline">বিস্তারিত</a>{!out && <a href={`/p/${p.slug}#order`} class="btn btn-primary">অর্ডার করুন</a>}</div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
      {groups.length === 0 && <div class="empty"><p>এখানে এখনো কোনো পণ্য নেই।</p><a href="/" class="btn btn-primary">হোমে যান</a></div>}
      {description && <div class="wrap details" dangerouslySetInnerHTML={{ __html: description }} />}
      {pages > 1 && <nav class="px-pager" aria-label="পাতা">{Array.from({ length: pages }, (_, i) => i + 1).map((n) => (n === pageNo ? <span class="on">{bn(n)}</span> : <a href={`?page=${n}`}>{bn(n)}</a>))}</nav>}
    </div>
  );
};

/* ---------- পণ্যের পেজ ---------- */
/** দোলনার নিজের রঙের আসল ছবি (SKU ধরে): [ফাইল, নিচের রাউন্ড ছবির কত % নিচে] */
const FRAME_PHOTOS: Record<string, [string, number]> = {
  dolna127: ["18-blue", 60], dolna129: ["18-yellow", 68], dolna131: ["18-red", 73], dolna132: ["18-pink", 71], dolna133: ["18-maroon", 69],
  dolna122: ["26-blue", 68], dolna123: ["26-yellow", 75], dolna125: ["26-pink", 70], dolna128: ["26-red", 80],
};
const FramePhoto = ({ p }: { p: Product }) => {
  const f = FRAME_PHOTOS[p.sku ?? ""];
  if (!f) return p.image ? <span class="dd-frame-pic"><img src={imageUrl(p.image)} alt="" width="360" height="360" loading="lazy" /></span> : null;
  return (
    <span class="dd-frame-pic">
      <img src={lightUrl(`demo/dd-frame-${f[0]}.jpg`)} alt="দোলনার উপরের আর নিচের রাউন্ড ফ্রেম" width="360" height="360" loading="lazy" />
      <i style="top:9%">১</i><i style={`top:${f[1]}%`}>২</i>
    </span>
  );
};
/** ফ্রি জিনিসের আসল ছবি; যেটার ছবি নেই (চায়না রশি) সেখানে মাপটা লেখা থাকে */
const FreePhoto = ({ text, sku }: { text: string; sku?: string | null }) => {
  const f = FRAME_PHOTOS[sku ?? ""]?.[0];
  const file = /গদি/.test(text) ? (/লাল/.test(text) ? "dd-godi-26" : `dd-godi-${f?.startsWith("18") ? f : "18-pink"}`) : /শিকল|চেইন/.test(text) ? "dd-shikol" : null;
  if (file) return <img src={lightUrl(`demo/${file}.jpg`)} alt="" width="240" height="180" loading="lazy" />;
  return <em>{text.match(/[০-৯\d]+\s*(ফিট|ফুট|টি|টা)/)?.[0] ?? "ফ্রি"}</em>;
};
const SPEC_ICONS: [RegExp, string][] = [
  [/বসার জায়গা/, '<ellipse cx="12" cy="12" rx="9.500" ry="5.500"/><path d="M6.500 12h11M9 9.800L6.500 12 9 14.200M15 9.800l2.500 2.200-2.500 2.200"/>'],
  [/ওজন/, '<circle cx="12" cy="5.500" r="2.500"/><path d="M7 8h10a2 2 0 0 1 2 1.600l1.700 8.900a2 2 0 0 1-2 2.500H5.300a2 2 0 0 1-2-2.500L5 9.600A2 2 0 0 1 7 8z"/>'],
  [/উচ্চতা/, '<path d="M12 3v18M8.500 6.500L12 3l3.500 3.500M8.500 17.500L12 21l3.500-3.500"/>'],
];
const factRows = (list: string[]) =>
  list.map((f) => {
    const [main = "", note = ""] = f.split("|").map((x) => x.trim());
    const i = main.indexOf(":");
    return { k: i > 0 ? main.slice(0, i).trim() : "", v: i > 0 ? main.slice(i + 1).trim() : main, note };
  });
/** "সাথে ফ্রি পাচ্ছেন": শিরোনামসহ টেবিল, দামের নিচে আর অর্ডার বোতামের উপরে */
const Free = ({ list, p }: { list: string[]; p: Product }) => {
  const free = factRows(list).filter((r) => r.k === "ফ্রি");
  if (!free.length) return null;
  return (
    <table class="dd-free">
      <caption>{svg('<path d="M4 11.500h16V20H4zM3 7.500h18v4H3zM12 7.500V20M12 7.500C9 7.500 7 6.300 7 4.800S9.500 2.700 12 7.500zM12 7.500c3 0 5-1.200 5-2.700S14.500 2.700 12 7.500z"/>')}সাথে ফ্রি পাচ্ছেন</caption>
      <tbody>{free.map((r) => <tr><td class="pic"><FreePhoto text={r.v} sku={p.sku} /></td><th scope="row">{r.v}{r.note && <small>{r.note}</small>}</th><td class="tag"><i>ফ্রি</i></td></tr>)}</tbody>
    </table>
  );
};
/**
 * পণ্যের ছোট তথ্য, প্যানেলের "মূল বৈশিষ্ট্য" ঘর থেকে (প্রতি লাইনে "নাম: তথ্য | ছোট ব্যাখ্যা")।
 * "ফ্রেম:" ছবিসহ, "ফ্রি:" আলাদা টেবিলে (Free), বাকিগুলো উপরে (মাপ আর গুণ)।
 */
const Facts = ({ list, p }: { list: string[]; p: Product }) => {
  const rows = factRows(list);
  const frame = rows.find((r) => r.k === "ফ্রেম");
  const rest = rows.filter((r) => r !== frame && r.k !== "ফ্রি");
  // মাপগুলো বড় সংখ্যায় পাশাপাশি, বাকিগুলো (সুতা, গ্যারান্টি) নিচে টিক দিয়ে
  const sizes = rest.filter((r) => SPEC_ICONS.some(([re]) => re.test(r.k)) && /^[০-৯\d]/.test(r.v));
  const plain = rest.filter((r) => !sizes.includes(r));
  return (
    <>
      {rest.length > 0 && (
        <div class="dd-spec">
          {sizes.length > 0 && <dl>{sizes.map((r) => { const [, n = r.v, unit = ""] = r.v.match(/^([০-৯\d.,-]+)\s*(.*)$/) ?? []; return <div>{svg(SPEC_ICONS.find(([re]) => re.test(r.k))![1])}<dd><b>{n}</b>{unit && <small>{unit}</small>}</dd><dt>{r.k}</dt></div>; })}</dl>}
          {plain.length > 0 && <ul>{plain.map((r) => <li>{svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>')}{r.k ? `${r.v} ${r.k}` : r.v}</li>)}</ul>}
        </div>
      )}
      {frame && <div class="dd-frame"><FramePhoto p={p} /><div><small>ভেতরের ফ্রেম</small><b>{frame.v}</b>{FRAME_PHOTOS[p.sku ?? ""] && <ol><li><i>১</i>উপরের রাউন্ড</li><li><i>২</i>নিচের রাউন্ড</li></ol>}{frame.note && <p>{frame.note}</p>}</div></div>}
    </>
  );
};
/** বড় ছবির সারি: মোবাইলে নিজে সরে, দুই পাশে তীর, আঙুলেও টানা যায় (app.js [data-dd-strip]); কম্পিউটারে পাশাপাশি */
const Strip = ({ list }: { list: Product[] }) => (
  <div class="dd-slide" data-dd-strip>
    <div class="dd-strip">
      {list.map((x) => (
        <a href={`/p/${x.slug}`}>
          <Swing p={x} small />
          <span><b>{colorName(x)}</b><em>{taka(x.price)}</em><u>এই কালারটা দেখুন</u></span>
        </a>
      ))}
    </div>
    <button type="button" class="prev" aria-label="আগের কালার" hidden>{svg(BACK)}</button>
    <button type="button" class="next" aria-label="পরের কালার" hidden>{svg('<path d="M9.500 5l7 7-7 7"/>')}</button>
  </div>
);
/** একই মাপের অন্য কালার, নিচে অন্য মাপের একটা (আগে একই রঙেরটা) */
const Others = ({ p, all }: { p: Product; all: Product[] }) => {
  const rest = all.filter((x) => x.id !== p.id && !isOut(x));
  const same = rest.filter((x) => x.category_id === p.category_id).slice(0, 8);
  const diff = rest.filter((x) => x.category_id !== p.category_id);
  const other = diff.find((x) => colorName(x) === colorName(p)) ?? diff[0];
  if (!same.length && !other) return null;
  const z = other && (inches(other) === "১৮" ? SIZES.baby : inches(other) === "২৬" ? SIZES.chair : null);
  return (
    <section class="dd-others">
      <div class="wrap">
        {same.length > 0 && <>
          <h2>অন্য কালারের দোলনা</h2>
          <Strip list={same} />
        </>}
        {/* অন্য মাপের পুরো ক্যাটাগরিতে যায়, যাতে সব কালার একসাথে দেখা যায় */}
        {other && <a href={other.category_id ? `/c/${other.category_id}` : `/p/${other.slug}`} class="dd-other"><img src={closeUp(other)} alt="" width="360" height="360" loading="lazy" /><span><b>{z ? z.ask : "এটাও দেখতে পারেন"}</b>{inches(other) ? `${inches(other)} ইঞ্চি দোলনা` : other.name}, {taka(other.price)}{z && <small>{z.load} ওজন নেয়, সব কালার দেখুন</small>}</span>{svg('<path d="M9.500 5l7 7-7 7"/>')}</a>}
      </div>
    </section>
  );
};
/** কাছ থেকে তোলা চারকোনা ছবি: ছোট ঘরের জন্য */
const closeUp = (p: Product) => { const f = FRAME_PHOTOS[p.sku ?? ""]?.[0]; return lightUrl(f ? `demo/dd-frame-${f}.jpg` : p.image); };

const Landing = ({ p, variants = [], settings: s, form, closed, cfg, reviews, siblings = [] }: LandingProps) => {
  const imgs = [p.image, ...parseGallery(p.gallery_json)].filter((k, i, a): k is string => !!k && a.indexOf(k) === i).slice(0, 8);
  // পোস্টারের আগে পুরো দোলনার ছবি; পোস্টারটা দ্বিতীয় ছবি হিসেবে থাকে
  if (imgs[0] && fullKey(imgs[0]) !== imgs[0]) imgs.unshift(fullKey(imgs[0]));
  const off = discountPercent(p.price, p.compare_price);
  const yt = youtubeId(p.youtube_url);
  const phone = tel(s.contact_phone);
  const wa = waHref(s);
  const fd = p.free_delivery === 1;
  return (
    <div class="dd dd-p">
      <a href={p.category_id ? `/c/${p.category_id}` : "/products"} class="dd-back" aria-label="আগের পাতায় ফিরুন" data-dd-back>{svg(BACK)}</a>
      <div class="wrap dd-p-top">
        <div class="pp-gallery" data-pp-gallery>
          {imgs.length > 1 ? (
            <div class="pp-main-img">
              <div class="dd-slides" data-pp-slides tabindex={0} role="group" aria-label="পণ্যের ছবি">{imgs.map((k, i) => <img src={lightUrl(k)} alt={i ? `${p.name}, ছবি ${bn(i + 1)}` : p.name} width="800" height="800" {...(i ? { loading: "lazy" as const, fetchpriority: "low" as const } : { fetchpriority: "high" as const })} />)}</div>
              <span class="dd-count" data-pp-count aria-hidden="true">{bn(1)}/{bn(imgs.length)}</span>
            </div>
          ) : (
            <div class="pp-main-img"><div class="dd-slides"><img src={fullImage(p)} alt={p.name} width="800" height="800" fetchpriority="high" /></div></div>
          )}
          {imgs.length > 1 && (
            <div class="pp-thumbs">{imgs.map((k, i) => <button type="button" class={i ? "" : "on"} data-pp-thumb={lightUrl(k)} aria-label={`ছবি ${bn(i + 1)}`}><img src={lightUrl(k, true)} alt="" width="80" height="80" loading="lazy" /></button>)}</div>
          )}
        </div>
        <div class="dd-p-info">
          <h1>{p.name}</h1>
          <div class="dd-price"><b>{taka(p.price)}</b>{p.compare_price && p.compare_price > p.price && <del>{taka(p.compare_price)}</del>}{off > 0 && <span>{bn(off)}% ছাড়</span>}</div>
          <Free list={parseFeatures(p.features)} p={p} />
          <div class="dd-cod">
            <b>হাতে পেয়ে, দেখে তারপর টাকা দিন।</b>
            {!closed && <a href="#order" class="btn btn-primary btn-block">এখনই অর্ডার করুন</a>}
          </div>
          {phone && <a href={`tel:${phone}`} class="btn btn-outline btn-block btn-lg dd-p-call">কল করে অর্ডার করুন: {s.contact_phone}</a>}
          <Facts list={parseFeatures(p.features)} p={p} />
        </div>
      </div>
      <Others p={p} all={siblings} />
      {(yt || reviews) && (
        <div class="wrap dd-p-more">
          {yt && <div class="video" data-yt={yt}><button type="button" class="video-thumb" aria-label="ভিডিও চালান"><img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="ভিডিও" loading="lazy" width="480" height="360" /><span class="play">▶</span></button></div>}
          {reviews ? <>{reviews}</> : null}
        </div>
      )}
      {/* মোবাইলে নিচ থেকে ওঠা ফর্ম; JS না চললে পেজের নিচে সাধারণ ফর্ম */}
      <section id="order" class="dd-order" data-sheet={form ? "open" : ""} aria-label="অর্ডার ফর্ম">
        <button type="button" class="dd-scrim" data-sheet-close tabindex={-1} aria-hidden="true"></button>
        <div class="dd-sheet">
          <h2>অর্ডার কনফার্ম করতে নিচের ফর্মে তথ্যগুলো দিন</h2>
          <div class="dd-sum"><img src={closeUp(p)} alt="" width="64" height="64" loading="lazy" /><div><b>{p.name}</b><span>{taka(p.price)}</span></div><button type="button" class="dd-x" data-sheet-close aria-label="বন্ধ করুন">{svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
          {closed ? <div class="alert alert-error">{closed}</div> : (
            <>
              <OrderForm settings={s} subtotal={p.price} basePrice={p.price} productId={p.id} trackId={trackId(s, p)} source="landing" form={form} variants={variants} variantStyle={cfg?.pd_variant_style} freeDelivery={fd} />
              {!variants.length && (
                <form method="post" action="/cart/add" class="dd-more">
                  <input type="hidden" name="product_id" value={String(p.id)} />
                  <button type="submit" class="btn-link">একাধিক দোলনা নিতে চান? কার্টে যোগ করুন</button>
                </form>
              )}
            </>
          )}
        </div>
      </section>
      <div class="dd-buy">
        {wa && <a href={wa} target="_blank" rel="noopener" class="wa" aria-label="WhatsApp-এ জিজ্ঞেস করুন">{svg(CHAT)}</a>}
        {closed ? <a href={phone ? `tel:${phone}` : "/"} class="btn btn-primary">কল করুন</a> : <a href="#order" class="btn btn-primary">অর্ডার করুন, {taka(p.price)}</a>}
      </div>
    </div>
  );
};

/* ---------- ধন্যবাদ ---------- */
/**
 * ধন্যবাদ পেজ: অন্য কোনো পণ্য দেখানো হয় না (মোঃ: ক্রেতা বিভ্রান্ত হয়, দ্বিতীয়বার অর্ডার করে ফেলে)।
 * ভেরিফাইয়ের কল সকাল ১০টা থেকে রাত ১০টা (ঢাকার সময়); এর বাইরের অর্ডারে লেখা আলাদা। ক্রেতা চাইলে নিজেও WhatsApp বা কলে ভেরিফাই করে।
 */
export const callOpen = (createdAt: string) => {
  const d = new Date(createdAt.replace(" ", "T") + (/Z$|[+-]\d\d:?\d\d$/.test(createdAt) ? "" : "Z"));
  const h = new Date(d.getTime() + 6 * 3600_000).getUTCHours();
  return h >= 10 && h < 22;
};
/** WhatsApp-এ আগে থেকে লেখা থাকে — ক্রেতা শুধু Send চাপে */
const verifyText = (o: ThanksProps["order"], items: ThanksProps["items"], left: number) => [
  "আমি আমার অর্ডারটা ভেরিফাই করতে চাই।", "",
  `অর্ডার নম্বর: ${o.order_no}`,
  ...items.map((i) => `পণ্য: ${i.product_name}${i.variant_label ? ` (${i.variant_label})` : ""}, ${bn(i.qty || 1)}টা`),
  `মোট: ${taka(left)} (ডেলিভারি চার্জসহ)`,
  `নাম: ${o.name}`,
  `মোবাইল: ${enNum(o.phone)}`,
  `ঠিকানা: ${o.address}`,
].join("\n");
/** ছবির চাবি থেকে একই দোলনার কাছ থেকে তোলা ছবি (ছোট ঘরে কালার বোঝা যায়) */
const nearUrl = (key: string) => {
  const f = (LIGHT[key] ?? key).match(/(?:dd-full-|dreamdolna-)(18|26)c?-([a-z]+)/);
  return f ? lightUrl(`demo/dd-frame-${f[1]}-${f[2]}.jpg`) : lightUrl(key, true);
};
const Thanks = ({ order: o, items, settings: s, images }: ThanksProps) => {
  const phone = tel(s.contact_phone);
  const wa = waHref(s);
  const open = callOpen(o.created_at);
  const left = Math.max(0, o.total - (o.pay_trx ? o.advance_amount ?? 0 : 0));
  return (
    <div class="dd dd-thanks">
      <div class="wrap">
        <svg viewBox="0 0 80 80" width="72" height="72" aria-hidden="true">{raw('<circle cx="40" cy="40" r="39" fill="#14733f" stroke="none"/><path d="M23 41l12 12 23-25" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>')}</svg>
        <h1>আপনার অর্ডারটা আমরা পেয়েছি</h1>
        <p class="dd-ono">অর্ডার নম্বর <strong>{o.order_no}</strong></p>
        <section class="dd-callbox">
          <i><Icon name="phone" /></i>
          {open ? (
            <div>
              <h2>কিছুক্ষণের মধ্যে আপনাকে কল করব</h2>
              <p><b>{enNum(o.phone)}</b> নম্বরে কল করে অর্ডারটা ভেরিফাই করব, তারপর দোলনাটা পাঠিয়ে দেব।</p>
            </div>
          ) : (
            <div>
              <h2>সকাল ১০টা থেকে রাত ১০টার মধ্যে কল করব</h2>
              <p><b>{enNum(o.phone)}</b> নম্বরে কল করে অর্ডারটা ভেরিফাই করব, তারপর দোলনাটা পাঠিয়ে দেব।</p>
            </div>
          )}
        </section>
        {(wa || phone) && (
          <section class="dd-help">
            <h2>চাইলে নিজেই ভেরিফাই করে নিন</h2>
            <p>{wa ? "WhatsApp-এ অর্ডারের সব তথ্য লেখাই থাকবে, শুধু Send চাপবেন।" : "নিচের নম্বরে কল করুন।"}</p>
            <div>
              {wa && <a class="w" href={`${wa}?text=${encodeURIComponent(verifyText(o, items, left))}`} target="_blank" rel="noopener">{svg(CHAT)}<span><b>WhatsApp-এ ভেরিফাই করুন</b>{enNum(s.whatsapp ?? "")}</span></a>}
              {phone && <a href={`tel:${phone}`}><Icon name="phone" /><span><b>কল করে ভেরিফাই করুন</b>{enNum(s.contact_phone ?? "")}{open ? "" : ", সকাল ১০টা থেকে"}</span></a>}
            </div>
          </section>
        )}
        {s.thanks_message && <p class="dd-note">{fillThanks(s.thanks_message, o, s)}</p>}
        <section class="dd-bill">
          {items.map((i) => {
            const img = images?.[i.product_id ?? 0];
            return <div class="dd-item">{img && <img src={nearUrl(img)} alt="" width="64" height="64" />}<span>{i.product_name}{i.variant_label ? ` (${i.variant_label})` : ""}{(i.qty || 1) > 1 ? ` × ${bn(i.qty)}` : ""}</span><b>{taka(i.price * (i.qty || 1))}</b></div>;
          })}
          <div><span>ডেলিভারি চার্জ</span><b>{taka(o.delivery_charge)}</b></div>
          {o.discount > 0 && <div><span>{o.coupon_code ? `কুপন ছাড় (${o.coupon_code})` : "ছাড়"}</span><b>-{taka(o.discount)}</b></div>}
          {o.pay_trx && <div><span>অগ্রিম পাঠিয়েছেন (TrxID {o.pay_trx})</span><b>-{taka(o.advance_amount ?? 0)}</b></div>}
          <div class="dd-sum"><span>{o.pay_trx ? "বাকি" : "মোট"}<small>দোলনা হাতে পেয়ে দেবেন</small></span><b>{taka(left)}</b></div>
          <p><b>ঠিকানা:</b> {o.address}</p>
          <p>{deliveryPromise(s.delivery_time_outside)}।</p>
        </section>
        {o.pay_trx && <p class="small">আপনার অগ্রিম পেমেন্ট মিলিয়ে দেখে অর্ডার কনফার্ম করা হবে।</p>}
        <p class="dd-once">অর্ডার একবার দিলেই হয়ে যায়, আবার দিতে হবে না।</p>
      </div>
    </div>
  );
};

const views: CustomThemeViews = { Header, Home, Listing, Landing, Thanks };
export default views;
