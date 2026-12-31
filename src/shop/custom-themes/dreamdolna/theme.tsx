/**
 * Dream Dolna — হোম: ছোট হিরো + দুই ক্যাটাগরির কার্ড → ক্যাটাগরি ধরে পণ্য → দুই মাপের তুলনা → কেন আমরা → কল।
 * পণ্যের পেজ: ছবি, দাম, ছোট তথ্যের তালিকা (features), অন্য কালারের দোলনা, অর্ডার ফর্ম। বিবরণ আর ডেলিভারির আলাদা ঘর মোঃ বাদ দিয়েছেন (৩১ ডিসেম্বর ২০২৬)।
 * হেডার, ফুটার আর কার্ড মূল থিমের; চেহারা public/custom-themes/dreamdolna/style.css-এ।
 * লেখার তথ্যগুলো dreamdolna.com-এর আগের সাইট থেকে (ওজন, মাপ, সাথে কী থাকে)।
 */
import { raw } from "hono/html";
import { bn, discountPercent, imageUrl, logoOnDark, taka, youtubeId } from "../../lib/format";
import { trackId } from "../../lib/old-urls";
import { parseFeatures, parseGallery, type Product } from "../../lib/products";
import { OrderForm, ProductCard } from "../../views/shop";
import { StoreHeader, waHref } from "../../views/pro";
import { Icon } from "../../views/icons";
import type { CustomThemeViews, HeaderProps, HomeProps, LandingProps } from "../types";

const tel = (n?: string) => (n || "").replace(/[^\d+]/g, "");

/* ---------- হেডার: মূল হেডার + মোবাইলে ক্যাটাগরির বোতাম (মেনু না খুলেই) ---------- */
/** আমাদের আঁকা লোগো থাকলে হেডারে তার নড়া রূপ (দোলনা একটু দোলে, তারপর থামে); দোকানদার অন্য লোগো দিলে সেটাই */
const headerLogo = (s: HeaderProps["s"]) => (s.logo === "demo/dreamdolna2-logo.svg" ? { ...s, logo: "demo/dreamdolna2-anim.svg" } : s);
/** মেনুতে ক্যাটাগরির নামের নিচে এক লাইনে মাপ আর ওজন */
const menuInfo = (name: string) => (/baby|বেবি/i.test(name) ? "১৮ ইঞ্চি · ৫০-৬০ কেজি" : /chair|চেয়ার/i.test(name) ? "২৬ ইঞ্চি · ১৫০-২০০ কেজি" : "");
/** মোবাইলের পাশের মেনু: ক্যাটাগরি, কেনাকাটা, তথ্যের পেজ, নিচে কল আর WhatsApp */
const Menu = ({ s, nav, pages = [], cartCount }: HeaderProps) => {
  const wa = waHref(s);
  const phone = tel(s.contact_phone);
  return (
    <>
      <aside class="px-drawer dd-menu" aria-label="মেনু">
        <div class="px-drawer-head">
          <a href="/" class="dd-menu-logo">{s.logo ? <img src={logoOnDark(s.logo)} alt={s.site_name || ""} height="46" /> : s.site_name}</a>
          <label for="px-drawer" class="px-icon-btn" aria-label="বন্ধ করুন"><Icon name="x" /></label>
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
const Header = (p: HeaderProps) => (
  <>
    <StoreHeader {...p} s={headerLogo(p.s)} drawer={<Menu {...p} />} />
    {p.nav.length > 0 && (
      <nav class="dd-mcats" aria-label="ক্যাটাগরি">{p.nav.slice(0, 4).map((x) => <a href={`/c/${x.id}`}>{x.name}</a>)}</nav>
    )}
  </>
);

/* ---------- হোম ---------- */
const WHY = [
  ["নিজস্ব কারখানায় তৈরি", "আমরা শুধু নিজেদের তৈরি দোলনাই বিক্রি করি"],
  ["রডের ফ্রেম, কটন সুতা", "১৬ মিলি রডের ২টা রাউন্ডে ১০০% কটন সুতায় হাতে বোনা"],
  ["দেখে তারপর টাকা", "হাতে পেয়ে পছন্দ হলে তবেই মূল্য দিন"],
  ["সারা বাংলাদেশে ডেলিভারি", "ক্যাশ অন ডেলিভারিতে ঘরে পৌঁছে যাবে"],
] as const;

/** দুই মাপের তুলনা — ক্যাটাগরির লিংক ধরে */
const SIZES = {
  "baby-dolna": { size: "১৮ ইঞ্চি", seat: "১৮ ইঞ্চি রাউন্ড", load: "৫০-৬০ কেজি", height: "৬০ ইঞ্চি", frame: "১৬ মিলি রডের ২টা রাউন্ড", with: "ব্লু কালারের ১টি গদি আর ঝুলানোর ৬ ফিট চায়না রশি" },
  "chair-dolna": { size: "২৬ ইঞ্চি", seat: "২৬ ইঞ্চি রাউন্ড", load: "১৫০-২০০ কেজি", height: "৬০ ইঞ্চি", frame: "১৬ মিলি রডের ২টা রাউন্ড", with: "লাল কালারের ২টি গদি, ৩ ফিট এসএস শিকল আর এস হুক" },
} as const;
const sizeOf = (slug?: string | null) => (slug && slug in SIZES ? SIZES[slug as keyof typeof SIZES] : null);

/** ছোট ঘরে তথ্য লেখা ছবি পড়া যায় না, তাই গ্যালারির পরিষ্কার ছবিটা */
const tileImage = (p?: Product) => (p?.image?.startsWith("demo/dreamdolna-26") ? parseGallery(p.gallery_json)[0] : undefined) ?? p?.image ?? null;
const Home = ({ s, cfg, sections }: HomeProps) => {
  const low = (list: Product[]) => Math.min(...list.map((x) => x.price));
  const rows = sections.map((x) => ({ ...x, z: sizeOf(x.category.slug) })).filter((x) => x.z);
  return (
    <div class="dd">
      <section class="dd-hero">
        <div class="wrap dd-hero-in">
          <div class="dd-hero-text">
            <h1>নিজস্ব কারখানায় হাতে বোনা দোলনা</h1>
            <p>সারা বাংলাদেশে ক্যাশ অন ডেলিভারি। হাতে পেয়ে, দেখে তারপর টাকা দিন।</p>
          </div>
          {sections.length > 0 && (
            <div class="dd-cats">
              {sections.slice(0, 4).map((x, i) => (
                <a href={`/c/${x.category.id}`} class="dd-cat">
                  <img src={imageUrl(x.category.image || tileImage(x.products[0]))} alt={x.category.name} width="480" height="480" {...(i === 0 ? { fetchpriority: "high" as const } : {})} />
                  <span><b>{x.category.name}</b><small>{sizeOf(x.category.slug) ? `${sizeOf(x.category.slug)!.size} · ` : ""}{taka(low(x.products))}</small></span>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      <div id="products">
        {sections.map((x) => (
          <section class="wrap dd-sec">
            <div class="dd-head"><h2>{x.category.name}</h2><a href={`/c/${x.category.id}`} class="btn btn-primary">সব দেখুন</a></div>
            <div class="grid px-grid">{x.products.map((p) => <ProductCard p={p} cfg={cfg} />)}</div>
          </section>
        ))}
      </div>

      {rows.length > 1 && (
        <section class="dd-soft">
          <div class="wrap dd-narrow">
            <h2 class="dd-title">কোন মাপটা আপনার জন্য?</h2>
            <table class="dd-cmp">
              <thead><tr><th></th>{rows.map((x) => <th><a href={`/c/${x.category.id}`}>{x.z!.size}</a></th>)}</tr></thead>
              <tbody>
                {([["বসার জায়গা", "seat"], ["ভেতরের ফ্রেম", "frame"], ["ওজন নেয়", "load"], ["উচ্চতা", "height"], ["সাথে ফ্রি", "with"]] as const).map(([label, k]) => (
                  <tr><th>{label}</th>{rows.map((x) => <td>{x.z![k]}</td>)}</tr>
                ))}
                <tr class="dd-cmp-price"><th>দাম</th>{rows.map((x) => <td>{taka(low(x.products))}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section class="wrap dd-sec">
        <h2 class="dd-title">কেন ড্রিম দোলনা?</h2>
        <div class="dd-why">{WHY.map(([t, d]) => <div><b>{t}</b><p>{d}</p></div>)}</div>
      </section>

      {s.contact_phone && (
        <section class="dd-call">
          <div class="wrap"><div><b>কোনটা নেবেন বুঝতে পারছেন না?</b><p>কল করুন, আমরা সাহায্য করব।</p></div><a href={`tel:${tel(s.contact_phone)}`} class="btn btn-lg">{s.contact_phone}</a></div>
        </section>
      )}
    </div>
  );
};

/* ---------- পণ্যের পেজ ---------- */
const FACT_ICONS: [RegExp, string][] = [
  [/বসার জায়গা/, '<ellipse cx="12" cy="12" rx="9" ry="5"/><path d="M6 12h12M8.5 10L6 12l2.5 2M15.5 10L18 12l-2.5 2"/>'],
  [/ওজন/, '<circle cx="12" cy="5.5" r="2.5"/><path d="M7 8h10a2 2 0 0 1 2 1.600l1.700 8.900a2 2 0 0 1-2 2.500H5.300a2 2 0 0 1-2-2.500L5 9.600A2 2 0 0 1 7 8z"/>'],
  [/সুতা|ম্যাটেরিয়াল/, '<path d="M12 21v-6M12 15c-1.5 2-5.5 1.5-6.5-.5S5.5 10 7.5 10C7 6.5 9.5 4 12 5.5 14.5 4 17 6.5 16.5 10c2 0 3 2.5 2 4.500s-5 2.5-6.5.5z"/>'],
  [/কালার|রং/, '<path d="M12 3l8 3v6c0 4.800-3.400 7.800-8 9-4.600-1.200-8-4.200-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'],
  [/উচ্চতা/, '<path d="M12 3v18M8.5 6.500L12 3l3.5 3.500M8.5 17.500L12 21l3.5-3.5"/>'],
];
const svg = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true">{raw(d)}</svg>;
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
      <img src={imageUrl(`demo/dd-frame-${f[0]}.jpg`)} alt="দোলনার উপরের আর নিচের রাউন্ড ফ্রেম" width="360" height="360" loading="lazy" />
      <i style="top:9%">১</i><i style={`top:${f[1]}%`}>২</i>
    </span>
  );
};
/** ফ্রি জিনিসের আসল ছবি; যেটার ছবি নেই (চায়না রশি) সেখানে মাপটা লেখা থাকে */
const FreePhoto = ({ text, sku }: { text: string; sku?: string | null }) => {
  const f = FRAME_PHOTOS[sku ?? ""]?.[0];
  const file = /গদি/.test(text) ? (/লাল/.test(text) ? "dd-godi-26" : `dd-godi-${f?.startsWith("18") ? f : "18-pink"}`) : /শিকল|চেইন/.test(text) ? "dd-shikol" : null;
  if (file) return <img src={imageUrl(`demo/${file}.jpg`)} alt="" width="240" height="180" loading="lazy" />;
  return <em>{text.match(/[০-৯\d]+\s*(ফিট|ফুট|টি|টা)/)?.[0] ?? "ফ্রি"}</em>;
};
/**
 * পণ্যের ছোট তথ্য, প্যানেলের "মূল বৈশিষ্ট্য" ঘর থেকে (প্রতি লাইনে "নাম: তথ্য | ছোট ব্যাখ্যা")।
 * "ফ্রেম:" উপরে ছবিসহ, "ফ্রি:" নিচের "সাথে ফ্রি পাচ্ছেন" ঘরে, বাকিগুলো আইকনসহ ছোট ঘরে।
 */
const Facts = ({ list, p }: { list: string[]; p: Product }) => {
  const rows = list.map((f) => {
    const [main = "", note = ""] = f.split("|").map((x) => x.trim());
    const i = main.indexOf(":");
    return { k: i > 0 ? main.slice(0, i).trim() : "", v: i > 0 ? main.slice(i + 1).trim() : main, note };
  });
  const frame = rows.find((r) => r.k === "ফ্রেম");
  const free = rows.filter((r) => r.k === "ফ্রি");
  const rest = rows.filter((r) => r !== frame && r.k !== "ফ্রি");
  return (
    <>
      {frame && <div class="dd-frame"><FramePhoto p={p} /><div><small>ভেতরের ফ্রেম</small><b>{frame.v}</b>{FRAME_PHOTOS[p.sku ?? ""] && <ol><li><i>১</i>উপরের রাউন্ড</li><li><i>২</i>নিচের রাউন্ড</li></ol>}{frame.note && <p>{frame.note}</p>}</div></div>}
      {rest.length > 0 && (
        <ul class="dd-facts">{rest.map((r) => <li>{svg(FACT_ICONS.find(([re]) => re.test(r.k || r.v))?.[1] ?? '<path d="M5 12.500l4.5 4.500L19 7.5"/>')}<span>{r.k && <small>{r.k}</small>}<b>{r.v}</b></span></li>)}</ul>
      )}
      {free.length > 0 && (
        <div class="dd-free"><h2>সাথে ফ্রি পাচ্ছেন</h2><ul>{free.map((r) => <li><FreePhoto text={r.v} sku={p.sku} /><span><b>{r.v}</b>{r.note && <small>{r.note}</small>}</span></li>)}</ul></div>
      )}
    </>
  );
};
const sizeName = (p: Product) => bn(p.name.match(/([০-৯\d]+)\s*ইঞ্চি/)?.[1] ?? "");
const colorName = (p: Product) => p.name.match(/^(.+?)\s*কালার/)?.[0] ?? p.name;
const isOut = (p: Product) => p.stock_status === "out" || (p.track_stock === 1 && (p.stock ?? 0) <= 0);
/** একই মাপের অন্য কালার (৪টা); কম পড়লে অন্য মাপের, আগে একই রঙেরটা, ছবিতে মাপ লেখা */
const Others = ({ p, all }: { p: Product; all: Product[] }) => {
  const rest = all.filter((x) => x.id !== p.id && !isOut(x));
  const same = rest.filter((x) => x.category_id === p.category_id).slice(0, 4);
  const other = rest.filter((x) => x.category_id !== p.category_id);
  const fill = [...other.filter((x) => colorName(x) === colorName(p)), ...other.filter((x) => colorName(x) !== colorName(p))].slice(0, same.length % 2);
  if (!same.length) return null;
  const size = sizeName(p);
  return (
    <section class="dd-others">
      <div class="wrap">
        <h2>অন্য কালারের দোলনা</h2>
        <p>{size && `একই ${size} ইঞ্চি${same.every((x) => x.price === p.price) ? ", একই দাম" : ""}। `}পছন্দের কালারে চাপ দিন।</p>
        <div class="dd-others-grid">
          {[...same, ...fill].map((x) => {
            const f = FRAME_PHOTOS[x.sku ?? ""]?.[0];
            return (
              <a href={`/p/${x.slug}`}>
                <img src={imageUrl(f ? `demo/dd-frame-${f}.jpg` : x.image)} alt={x.name} width="360" height="360" loading="lazy" />
                {x.category_id !== p.category_id && sizeName(x) && <i>{sizeName(x)} ইঞ্চি</i>}
                <span><b>{colorName(x)}</b><em>{taka(x.price)}</em></span>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
};
const Landing = ({ p, variants = [], settings: s, form, closed, cfg, reviews, siblings = [] }: LandingProps) => {
  const imgs = [p.image, ...parseGallery(p.gallery_json)].filter((k, i, a): k is string => !!k && a.indexOf(k) === i).slice(0, 8);
  const off = discountPercent(p.price, p.compare_price);
  const yt = youtubeId(p.youtube_url);
  const features = parseFeatures(p.features);
  const phone = tel(s.contact_phone);
  const fd = p.free_delivery === 1;
  return (
    <div class="dd dd-p">
      <div class="wrap">
        <div class="dd-p-top">
          <div class="pp-gallery" data-pp-gallery>
            {imgs.length > 1 ? (
              <div class="pp-main-img">
                <div class="dd-slides" data-pp-slides tabindex={0} role="group" aria-label="পণ্যের ছবি">{imgs.map((k, i) => <img src={imageUrl(k)} alt={i ? `${p.name}, ছবি ${bn(i + 1)}` : p.name} width="800" height="800" {...(i ? { loading: "lazy" as const } : { fetchpriority: "high" as const })} />)}</div>
                <span class="dd-count" data-pp-count aria-hidden="true">{bn(1)}/{bn(imgs.length)}</span>
              </div>
            ) : (
              <div class="pp-main-img"><img src={imageUrl(imgs[0] || null)} alt={p.name} width="800" height="800" fetchpriority="high" /></div>
            )}
            {imgs.length > 1 && (
              <div class="pp-thumbs">{imgs.map((k, i) => <button type="button" class={i ? "" : "on"} data-pp-thumb={imageUrl(k)} aria-label={`ছবি ${bn(i + 1)}`}><img src={imageUrl(k)} alt="" width="80" height="80" loading="lazy" /></button>)}</div>
            )}
          </div>
          <div class="dd-p-info">
            <h1>{p.name}</h1>
            <div class="dd-price"><b>{taka(p.price)}</b>{p.compare_price && p.compare_price > p.price && <del>{taka(p.compare_price)}</del>}{off > 0 && <span>{bn(off)}% ছাড়</span>}</div>
            <Facts list={features} p={p} />
            {!closed && <a href="#order" class="btn btn-primary btn-block btn-lg">অর্ডার করুন</a>}
            {phone && <a href={`tel:${phone}`} class="btn btn-outline btn-block btn-lg">কল করে অর্ডার করুন: {s.contact_phone}</a>}
            <p class="dd-note">প্রথমে হাতে পাবেন, দেখে পছন্দ হলে তবেই মূল্য পরিশোধ করুন।</p>
          </div>
        </div>
      </div>
      <Others p={p} all={siblings} />
      <div class="wrap">
        <div class="dd-p-main">
          <section id="order" class="dd-order">
            <h2>অর্ডার করতে নিচের তথ্য দিন</h2>
            <div class="order-product">
              <img src={imageUrl(p.image)} alt="" width="64" height="64" loading="lazy" />
              <div><strong>{p.name}</strong><br />{taka(p.price)}</div>
            </div>
            {closed ? <div class="alert alert-error">{closed}</div> : (
              <>
                <OrderForm settings={s} subtotal={p.price} basePrice={p.price} productId={p.id} trackId={trackId(s, p)} source="landing" form={form} variants={variants} variantStyle={cfg?.pd_variant_style} freeDelivery={fd} />
                {!variants.length && (
                  <form method="post" action="/cart/add" class="dd-more">
                    <input type="hidden" name="product_id" value={String(p.id)} />
                    <button type="submit" class="btn-link">একসাথে একাধিক দোলনা নিতে চান? কার্টে যোগ করুন</button>
                  </form>
                )}
              </>
            )}
          </section>
          <div class="dd-p-side">
            {yt && <div class="video" data-yt={yt}><button type="button" class="video-thumb" aria-label="ভিডিও চালান"><img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="ভিডিও" loading="lazy" width="480" height="360" /><span class="play">▶</span></button></div>}
            {reviews ? <>{reviews}</> : null}
          </div>
        </div>
      </div>
      {!closed && <a href="#order" class="sticky-order">অর্ডার করুন — {taka(p.price)}</a>}
    </div>
  );
};

const views: CustomThemeViews = { Header, Home, Landing };
export default views;
