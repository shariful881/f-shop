import { FONTS, fontsHref, styleAttr, type Landing, type Section } from "../lib/landing";
import type { Product, Variant } from "../lib/products";
import type { Settings } from "../lib/settings";
import { bn, discountPercent, imageUrl, taka, youtubeId } from "../lib/format";
import { OrderForm, type FormState } from "./shop";
import { sanitizeHtml } from "../lib/sanitize";
import type { Cfg } from "../lib/theme-config";

/** বিল্ডার দিয়ে বানানো ল্যান্ডিং পেজ — সেকশন ক্রম অনুযায়ী */
export const BuiltLanding = (p: { p: Product; landing: Landing; variants: Variant[]; settings: Settings; form?: FormState; closed?: string; editor?: boolean; cfg?: Cfg }) => {
  const prod = p.p;
  const off = discountPercent(prod.price, prod.compare_price);
  const priceRow = (
    <div class="landing-price">
      <span class="price big">{taka(prod.price)}</span>
      {prod.compare_price && prod.compare_price > prod.price && <del class="compare">{taka(prod.compare_price)}</del>}
      {off > 0 && <span class="badge inline">{bn(off)}% ছাড়</span>}
    </div>
  );

  const render = (sec: Section) => {
    const d = sec.data;
    switch (sec.type) {
      case "hero":
        return (
          <section class="lp-hero">
            <h1 class="landing-title">{d.headline || prod.headline || prod.name}</h1>
            {d.subheadline && <p class="lead">{d.subheadline}</p>}
            {d.show_price && priceRow}
            <a href="#order" class="btn btn-primary btn-block btn-lg">{d.button_text}</a>
          </section>
        );
      case "gallery": {
        const imgs = d.images?.length ? d.images : prod.image ? [prod.image] : [];
        if (!imgs.length) return null;
        if (d.layout === "grid") {
          // গ্রিড: ১/২/৩ কলাম, মোবাইলে ৩ কলাম → ২ কলাম (CSS)
          const [w, h] = d.ratio === "portrait" ? [600, 800] : [800, 800];
          return (
            <section class={`lp-gallery lp-grid lp-cols-${d.cols ?? 2} lp-ratio-${d.ratio ?? "square"}`}>
              {imgs.map((k, i) => (
                <figure>
                  <img src={imageUrl(k)} alt={d.captions?.[i] || prod.name} width={String(w)} height={String(h)} loading={i ? "lazy" : "eager"} />
                  {d.captions?.[i] && <figcaption>{d.captions[i]}</figcaption>}
                </figure>
              ))}
            </section>
          );
        }
        return (
          <section class="lp-gallery">
            <div class="gallery-track">
              {imgs.map((k, i) => <img src={imageUrl(k)} alt={prod.name} width="800" height="800" loading={i ? "lazy" : "eager"} fetchpriority={i ? undefined : "high"} />)}
            </div>
            {imgs.length > 1 && <p class="muted center">← সরিয়ে আরও ছবি দেখুন →</p>}
          </section>
        );
      }
      case "heading":
        if (!d.headline && !d.subheadline) return null;
        return (
          <section class={`lp-heading lp-h-${d.hsize ?? "md"} lp-al-${d.align ?? "center"}`}>
            {d.headline && <h2>{d.headline}</h2>}
            {d.subheadline && <p>{d.subheadline}</p>}
          </section>
        );
      case "image_text": {
        const k = d.images?.[0];
        if (!k && !d.title && !d.html) return null;
        return (
          <section class={`lp-imgtext lp-img-${d.side ?? "left"}${d.mobile_first === "text" ? " lp-text-first" : ""}`}>
            {k ? <img class="lp-it-img" src={imageUrl(k)} alt={d.title || prod.name} width="800" height="800" loading="lazy" /> : <span class="lp-it-img lp-ba-empty"></span>}
            <div class="lp-it-body">
              {d.title && <h2>{d.title}</h2>}
              {d.html && <div class="lp-rich" dangerouslySetInnerHTML={{ __html: d.html }} />}
              {d.button_text && <a href="#order" class="btn btn-primary">{d.button_text}</a>}
            </div>
          </section>
        );
      }
      case "video": {
        const yt = youtubeId(d.youtube_url || prod.youtube_url || "");
        if (!yt) return null;
        return (
          <div class="video" data-yt={yt}>
            <button type="button" class="video-thumb" aria-label="ভিডিও চালান">
              <img src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} alt="ভিডিও" loading="lazy" width="480" height="360" />
              <span class="play">▶</span>
            </button>
          </div>
        );
      }
      case "text":
        // ফাঁকা থাকলে পণ্যের বিস্তারিত (পণ্য স্টোরেজ থেকে)
        return d.html || prod.details_html ? <div class="details" dangerouslySetInnerHTML={{ __html: d.html || sanitizeHtml(prod.details_html || "") }} /> : null;
      case "image": {
        const k = d.images?.[0];
        if (!k) return null;
        return (
          <figure class="lp-image">
            <img src={imageUrl(k)} alt={d.title || prod.name} loading="lazy" width="1200" height="600" />
            {d.title && <figcaption>{d.title}</figcaption>}
          </figure>
        );
      }
      case "before_after": {
        const [a, b] = d.images ?? [];
        if (!a && !b) return null;
        return (
          <section class="lp-box lp-ba">
            {d.title && <h2>{d.title}</h2>}
            <div class="lp-ba-grid">
              {[a, b].map((k, i) => (
                <figure>
                  {k ? <img src={imageUrl(k)} alt={d.labels?.[i] ?? ""} loading="lazy" width="600" height="600" /> : <span class="lp-ba-empty"></span>}
                  <figcaption class={i ? "after" : "before"}>{d.labels?.[i]}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        );
      }
      case "steps":
        return d.items?.length ? (
          <section class="lp-box lp-steps">
            {d.title && <h2>{d.title}</h2>}
            <ol>{d.items.map((x) => <li>{x}</li>)}</ol>
          </section>
        ) : null;
      case "comparison":
        return d.rows?.length ? (
          <section class="lp-box lp-compare">
            {d.title && <h2>{d.title}</h2>}
            <table>
              <thead><tr><th></th><th class="us">{d.labels?.[0]}</th><th>{d.labels?.[1]}</th></tr></thead>
              <tbody>{d.rows.map((r) => <tr><td>{r.label}</td><td class="us">{r.us || "✓"}</td><td>{r.them || "✕"}</td></tr>)}</tbody>
            </table>
          </section>
        ) : null;
      case "guarantee":
        return (
          <section class="lp-guarantee">
            <span class="lp-g-ico" aria-hidden="true">✓</span>
            <div><h2>{d.title}</h2>{d.subheadline && <p>{d.subheadline}</p>}</div>
          </section>
        );
      case "cta":
        return (
          <section class="lp-cta">
            {d.headline && <h2>{d.headline}</h2>}
            {d.show_price && priceRow}
            <a href="#order" class="btn btn-primary btn-block btn-lg">{d.button_text}</a>
          </section>
        );
      case "contact": {
        // নম্বর দোকানের তথ্য থেকে; যেটার নম্বর নেই সেই বাটন আসে না
        const phone = (p.settings.contact_phone || "").replace(/[^\d+]/g, "");
        const waNum = (p.settings.whatsapp || "").replace(/\D/g, "").replace(/^88/, "");
        const btns = [
          d.call && phone && <a href={`tel:${phone}`} class="pd-btn pd-call">📞 {d.call_text}</a>,
          d.wa && waNum && <a href={`https://wa.me/88${waNum}?text=${encodeURIComponent(`${prod.name} সম্পর্কে জানতে চাই`)}`} target="_blank" rel="noopener" class="pd-btn pd-wa">💬 {d.wa_text}</a>,
        ].filter(Boolean);
        if (!btns.length) return p.editor ? <section class="lp-contact"><p class="muted center">কল / WhatsApp বাটন দেখাতে সেটিংস › দোকানের তথ্যে ফোন বা WhatsApp নম্বর দিন।</p></section> : null;
        return (
          <section class="lp-contact">
            {d.headline && <h2>{d.headline}</h2>}
            <div class="pd-btns">{btns}</div>
          </section>
        );
      }
      case "benefits":
        return d.items?.length ? (
          <section class="lp-box lp-benefits">
            {d.title && <h2>{d.title}</h2>}
            <ul>{d.items.map((x) => <li>{x}</li>)}</ul>
          </section>
        ) : null;
      case "reviews":
        return d.reviews?.length ? (
          <section class="lp-reviews">
            {d.title && <h2 class="center">{d.title}</h2>}
            <div class="review-grid">
              {d.reviews.map((r) => (
                <div class="review">
                  <div class="stars" aria-label={`${r.rating} তারকা`}>{"★".repeat(r.rating)}<span>{"★".repeat(5 - r.rating)}</span></div>
                  {r.text && <p>{r.text}</p>}
                  {r.image && <img src={imageUrl(r.image)} alt="রিভিউ" loading="lazy" />}
                  {r.name && <strong>— {r.name}</strong>}
                </div>
              ))}
            </div>
          </section>
        ) : null;
      case "faq":
        return d.faqs?.length ? (
          <section class="lp-faq">
            {d.title && <h2 class="center">{d.title}</h2>}
            {d.faqs.map((f) => <details class="faq-item"><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </section>
        ) : null;
      case "countdown":
        return (
          <section class="lp-countdown" data-countdown={d.mode} data-ends={d.mode === "fixed" ? d.ends_at : ""} data-minutes={String(d.minutes ?? 120)} data-key={`cd_${prod.id}_${sec.id}`}>
            {d.title && <p class="cd-title">{d.title}</p>}
            <div class="cd-boxes">
              {[["d", "দিন"], ["h", "ঘণ্টা"], ["m", "মিনিট"], ["s", "সেকেন্ড"]].map(([k, l]) => (
                <div class="cd-box"><span data-cd={k}>০০</span><small>{l}</small></div>
              ))}
            </div>
          </section>
        );
      case "trust":
        return d.items?.length ? (
          <section class="lp-trust">
            {d.title && <h2 class="center">{d.title}</h2>}
            <div class="trust-items">{d.items.map((x) => <span class="trust-item">✓ {x}</span>)}</div>
          </section>
        ) : null;
      case "order_form":
        return (
          <section id="order" class="order-section">
            <h2>{d.title}</h2>
            <div class="order-product">
              <img src={imageUrl(prod.image)} alt="" width="64" height="64" loading="lazy" />
              <div><strong>{prod.name}</strong><br />{taka(prod.price)}</div>
            </div>
            {p.closed ? <div class="alert alert-error">{p.closed}</div> : (
              <OrderForm settings={p.settings} subtotal={prod.price} basePrice={prod.price} productId={prod.id} source="landing" form={p.form} variants={p.variants} variantStyle={p.cfg?.pd_variant_style} freeDelivery={prod.free_delivery === 1} />
            )}
          </section>
        );
    }
  };

  const pageFont = p.landing.style?.font && FONTS[p.landing.style.font];
  // এডিটরে বন্ধ সেকশনও দেখায় না, কিন্তু খালি সেকশন ক্লিক করার জন্য একটা জায়গা রাখে
  const wrapSec = (sec: Section) => {
    const inner = render(sec);
    if (!inner && !p.editor) return null;
    const st = sec.style;
    const cls = ["lp-sec", `lp-sec-${sec.type}`, st?.bg ? "lp-has-bg" : "", st?.color ? "lp-has-fg" : "", st?.btn_bg ? "lp-has-btn" : "", st?.size ? `lp-size-${st.size}` : ""].filter(Boolean).join(" ");
    return (
      <div class={cls} style={styleAttr(st) || undefined} data-sec={p.editor ? sec.id : undefined}>
        <div class="wrap narrow">{inner ?? <p class="lp-empty">এই সেকশনে এখনো কিছু নেই — ক্লিক করে এডিট করুন</p>}</div>
      </div>
    );
  };

  return (
    <div class="landing built" style={pageFont ? `font-family:${pageFont.family},sans-serif` : undefined}>
      {fontsHref(p.landing) && <><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" /><link rel="stylesheet" href={fontsHref(p.landing)!} /></>}
      {p.landing.sections.filter((x) => x.enabled).map(wrapSec)}
      <a href="#order" class="sticky-order">{p.cfg?.pd_sticky_text || "অর্ডার করুন"} — {taka(prod.price)}</a>
    </div>
  );
};
