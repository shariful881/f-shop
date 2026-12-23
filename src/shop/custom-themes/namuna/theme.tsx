/**
 * নমুনা বুটিক — কাস্টম হোমপেজ (বড় হিরো + ক্যাটাগরির গোল ছবি + ভরসার সারি) আর ফুটারের উপরে ব্র্যান্ড ব্যান্ড।
 * হেডার আর কার্ড মূল থিমের (প্রো স্টোর), চেহারা style.css-এ।
 */
import { imageUrl, bn } from "../../lib/format";
import { StoreFooter, StoreHome } from "../../views/pro";
import type { CustomThemeViews, FooterProps, HomeProps } from "../types";

const Home = (p: HomeProps) => {
  const { s, sections } = p;
  const hero = s.banner_1;
  return (
    <>
      <section class="nm-hero">
        <div class="wrap nm-hero-in">
          <div class="nm-hero-text">
            <small class="nm-kicker">{s.site_name || "আমাদের দোকান"}</small>
            <h1>{s.seo_title || "যত্ন করে বাছাই করা পণ্য, সরাসরি আপনার দরজায়"}</h1>
            <p>{s.seo_description || "সারাদেশে হোম ডেলিভারি · পণ্য হাতে পেয়ে টাকা দিন"}</p>
            <div class="nm-hero-btns">
              <a href="#nm-shop" class="btn btn-primary btn-lg">কেনাকাটা শুরু করুন</a>
              {s.contact_phone && <a href={`tel:${s.contact_phone}`} class="btn btn-outline btn-lg">কল করুন</a>}
            </div>
          </div>
          {hero && <div class="nm-hero-img"><img src={imageUrl(hero)} alt={s.site_name || ""} width="600" height="600" fetchpriority="high" /></div>}
        </div>
      </section>
      {sections.length > 0 && (
        <nav class="wrap nm-cats" aria-label="ক্যাটাগরি">
          {sections.slice(0, 8).map((x) => (
            <a href={`/c/${x.category.id}`} class="nm-cat">
              <span class="nm-cat-img">{(x.category.image || x.products[0]?.image) ? <img src={imageUrl((x.category.image || x.products[0]?.image)!)} alt="" loading="lazy" width="96" height="96" /> : <b>{x.category.name.slice(0, 1)}</b>}</span>
              <span>{x.category.name}</span>
              <small>{bn(x.products.length)}টা পণ্য</small>
            </a>
          ))}
        </nav>
      )}
      <div class="wrap nm-trust">
        <div><b>সারাদেশে ডেলিভারি</b><small>ঢাকায় ১–২ দিন, বাইরে ২–৩ দিন</small></div>
        <div><b>ক্যাশ অন ডেলিভারি</b><small>পণ্য হাতে পেয়ে টাকা দিন</small></div>
        <div><b>সহজ রিটার্ন</b><small>সমস্যা থাকলে বদলে দিই</small></div>
      </div>
      <div id="nm-shop"><StoreHome {...p} /></div>
    </>
  );
};

const Footer = (p: FooterProps) => (
  <>
    <section class="nm-band">
      <div class="wrap">
        <b>{p.s.site_name || "আমাদের দোকান"}</b>
        <span>নতুন কালেকশন আর অফারের খবর পেতে আমাদের ফেসবুক পেজে যুক্ত থাকুন</span>
        {p.s.facebook_page && /^https:\/\//.test(p.s.facebook_page) && <a href={p.s.facebook_page} target="_blank" rel="noopener" class="btn btn-outline">ফেসবুক পেজ</a>}
      </div>
    </section>
    <StoreFooter {...p} />
  </>
);

const views: CustomThemeViews = { Home, Footer };
export default views;
