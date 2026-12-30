/**
 * Dream Dolna — হোম: ছোট হিরো + দুই ক্যাটাগরির কার্ড → ক্যাটাগরি ধরে পণ্য → দুই মাপের তুলনা → কেন আমরা → কল।
 * পণ্যের পেজ: ছবি, দাম, অন্য রং, পণ্যের তথ্য, একই পেজে অর্ডার ফর্ম।
 * হেডার, ফুটার আর কার্ড মূল থিমের; চেহারা public/custom-themes/dreamdolna/style.css-এ।
 * লেখার তথ্যগুলো dreamdolna.com-এর আগের সাইট থেকে (ওজন, মাপ, সাথে কী থাকে)।
 */
import { bn, discountPercent, imageUrl, taka, youtubeId } from "../../lib/format";
import { sanitizeHtml } from "../../lib/sanitize";
import { trackId } from "../../lib/old-urls";
import { deliveryCharge, oneArea } from "../../lib/settings";
import { areaLabel } from "../../lib/orders";
import { parseFeatures, parseGallery, type Product } from "../../lib/products";
import { OrderForm, ProductCard } from "../../views/shop";
import { StoreHeader } from "../../views/pro";
import type { CustomThemeViews, HeaderProps, HomeProps, LandingProps } from "../types";

const tel = (n?: string) => (n || "").replace(/[^\d+]/g, "");

/* ---------- হেডার: মূল হেডার + মোবাইলে ক্যাটাগরির বোতাম (মেনু না খুলেই) ---------- */
/** আমাদের আঁকা লোগো থাকলে হেডারে তার নড়া রূপ (দোলনা একটু দোলে, তারপর থামে); দোকানদার অন্য লোগো দিলে সেটাই */
const headerLogo = (s: HeaderProps["s"]) => (s.logo === "demo/dreamdolna2-logo.svg" ? { ...s, logo: "demo/dreamdolna2-anim.svg" } : s);
const Header = (p: HeaderProps) => (
  <>
    <StoreHeader {...p} s={headerLogo(p.s)} />
    {p.nav.length > 0 && (
      <nav class="dd-mcats" aria-label="ক্যাটাগরি">{p.nav.slice(0, 4).map((x) => <a href={`/c/${x.id}`}>{x.name}</a>)}</nav>
    )}
  </>
);

/* ---------- হোম ---------- */
const WHY = [
  ["নিজস্ব কারখানায় তৈরি", "আমরা শুধু নিজেদের তৈরি দোলনাই বিক্রি করি"],
  ["১০০% কটন সুতা", "হাতে বোনা, রঙের গ্যারান্টি সহ"],
  ["দেখে তারপর টাকা", "হাতে পেয়ে পছন্দ হলে তবেই মূল্য দিন"],
  ["সারা বাংলাদেশে ডেলিভারি", "ক্যাশ অন ডেলিভারিতে ঘরে পৌঁছে যাবে"],
] as const;

/** দুই মাপের তুলনা — ক্যাটাগরির লিংক ধরে */
const SIZES = {
  "baby-dolna": { size: "১৮ ইঞ্চি", seat: "১৮ ইঞ্চি রাউন্ড", load: "৫০-৬০ কেজি", height: "৬০ ইঞ্চি", with: "আরামদায়ক গদি আর উন্নতমানের রশি" },
  "chair-dolna": { size: "২৬ ইঞ্চি", seat: "২৬ ইঞ্চি রাউন্ড", load: "১৫০-২০০ কেজি", height: "৬০ ইঞ্চি", with: "২টি গদি, এস হুক আর শিকল" },
} as const;
const sizeOf = (slug?: string | null) => (slug && slug in SIZES ? SIZES[slug as keyof typeof SIZES] : null);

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
                  <img src={imageUrl(x.category.image || x.products[0]?.image || null)} alt={x.category.name} width="480" height="480" {...(i === 0 ? { fetchpriority: "high" as const } : {})} />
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
                {([["বসার জায়গা", "seat"], ["ওজন নেয়", "load"], ["উচ্চতা", "height"], ["সাথে পাবেন", "with"]] as const).map(([label, k]) => (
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
const COLORS: [RegExp, string][] = [[/ব্লু|নীল/, "নীল"], [/হলুদ/, "হলুদ"], [/লাল/, "লাল"], [/গোলাপি/, "গোলাপি"], [/মেরুন/, "মেরুন"]];
const colorOf = (name: string) => COLORS.find(([r]) => r.test(name))?.[1] ?? name;

const Landing = ({ p, variants = [], settings: s, form, closed, cfg, siblings = [], reviews }: LandingProps) => {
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
            <div class="pp-main-img"><img src={imageUrl(imgs[0] || null)} alt={p.name} width="800" height="800" fetchpriority="high" data-pp-big /></div>
            {imgs.length > 1 && (
              <div class="pp-thumbs">{imgs.map((k, i) => <button type="button" class={i ? "" : "on"} data-pp-thumb={imageUrl(k)} aria-label={`ছবি ${bn(i + 1)}`}><img src={imageUrl(k)} alt="" width="80" height="80" loading="lazy" /></button>)}</div>
            )}
          </div>
          <div class="dd-p-info">
            <h1>{p.name}</h1>
            <div class="dd-price"><b>{taka(p.price)}</b>{p.compare_price && p.compare_price > p.price && <del>{taka(p.compare_price)}</del>}{off > 0 && <span>{bn(off)}% ছাড়</span>}</div>
            {siblings.length > 1 && (
              <div class="dd-colors">
                <b>রং: {colorOf(p.name)}</b>
                <div>{siblings.map((x) => (
                  <a href={`/p/${x.slug}`} class={x.id === p.id ? "on" : ""} aria-current={x.id === p.id ? "page" : undefined}>
                    <img src={imageUrl(x.image)} alt="" width="72" height="72" loading="lazy" /><small>{colorOf(x.name)}</small>
                  </a>
                ))}</div>
              </div>
            )}
            {features.length > 0 && <ul class="dd-spec">{features.map((f) => { const i = f.indexOf(":"); return i > 0 ? <li><span>{f.slice(0, i)}</span><b>{f.slice(i + 1).trim()}</b></li> : <li><b>{f}</b></li>; })}</ul>}
            {!closed && <a href="#order" class="btn btn-primary btn-block btn-lg">অর্ডার করুন</a>}
            {phone && <a href={`tel:${phone}`} class="btn btn-outline btn-block btn-lg">কল করে অর্ডার করুন: {s.contact_phone}</a>}
            <p class="dd-note">প্রথমে হাতে পাবেন, দেখে পছন্দ হলে তবেই মূল্য পরিশোধ করুন।</p>
          </div>
        </div>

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
            {(p.details_html || p.short_desc) && (
              <section class="dd-box">
                <h2>পণ্যের বিস্তারিত</h2>
                {p.short_desc && <p>{p.short_desc}</p>}
                {p.details_html && <div class="details" dangerouslySetInnerHTML={{ __html: sanitizeHtml(p.details_html) }} />}
              </section>
            )}
            {yt && <div class="video" data-yt={yt}><button type="button" class="video-thumb" aria-label="ভিডিও চালান"><img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="ভিডিও" loading="lazy" width="480" height="360" /><span class="play">▶</span></button></div>}
            <section class="dd-box">
              <h2>ডেলিভারি আর পেমেন্ট</h2>
              <ul class="dd-spec">
                {!oneArea(s) && <li><span>ঢাকার ভিতরে</span><b>{fd ? "ফ্রি" : taka(deliveryCharge(s, "inside"))}</b></li>}
                <li><span>{areaLabel("outside", oneArea(s))}</span><b>{fd ? "ফ্রি" : taka(deliveryCharge(s, "outside"))}</b></li>
                {s.delivery_time_outside && <li><span>সময়</span><b>{s.delivery_time_outside}</b></li>}
                <li><span>পেমেন্ট</span><b>ক্যাশ অন ডেলিভারি</b></li>
              </ul>
              <p class="dd-note">অর্ডার করার পর কোনো রকম দামাদামি করবেন না।</p>
            </section>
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
