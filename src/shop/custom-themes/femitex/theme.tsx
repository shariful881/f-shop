/**
 * ফেমিটেক্স — হেডার, ফুটার (মোবাইলে নিচের মেনুসহ) আর হোম। বাকি পেজ views/wholesale.tsx-এ।
 * দাম, পণ্য, ফোন, ঠিকানা সব অ্যাডমিন থেকে; লেখাগুলো নিচের T-তে।
 */
import { bn, enNum, imageUrl } from "../../lib/format";
import { MadeBy, waHref } from "../../views/pro";
import { WholesaleCard } from "../../views/wholesale";
import { Art, artFor, Ui } from "../../views/wholesale-icons";
import type { CustomThemeViews, FooterProps, HeaderProps, HomeProps } from "../types";

const T = {
  bar: "শুধু দোকানদারদের জন্য পাইকারি",
  h1: "দোকানের মাল তুলুন সাইজ ধরে, পাইকারি দামে",
  sub: "ব্রা, পেন্টি, নিকাব, মাস্ক আর মোজা। কোন সাইজ কয় পিস লাগবে লিখে দিন, বেশি পিসে দাম কম।",
  steps: [
    ["দোকান রেজিস্টার করুন", "দোকানের নাম, ঠিকানা আর মোবাইল নম্বর দিন। সাথে সাথেই পাইকারি দাম দেখতে পাবেন।"],
    ["শিটে পিস লিখুন", "প্রতিটা সাইজের ঘর আছে। যত পিস লাগবে লিখুন, মোট দাম তখনই দেখাবে।"],
    ["মাল বুঝে টাকা দিন", "আমরা কল করে অর্ডার মিলিয়ে নেব। মাল দোকানে পৌঁছালে টাকা দেবেন।"],
  ] as [string, string][],
  faq: [
    ["খুচরা এক পিস কেনা যায়?", "না, এটা পাইকারি সাইট। প্রতিটা পণ্যে সর্বনিম্ন কত পিস নিতে হবে, সেটা পণ্যের পেজে লেখা থাকে।"],
    ["সর্বনিম্ন পিস কি এক সাইজেই নিতে হবে?", "না। একই পণ্যের সব সাইজ মিলিয়ে সর্বনিম্ন পিস হলেই চলবে।"],
    ["রং কি বেছে নেওয়া যায়?", "বেশির ভাগ পণ্য র‍্যান্ডম রঙে যায়। কোন কোন রং থেকে মিলিয়ে দেওয়া হবে, সেটা পণ্যের পেজে লেখা থাকে। বিশেষ রং লাগলে অর্ডারের নোটে লিখুন, স্টকে থাকলে চেষ্টা করা হবে।"],
    ["বেশি নিলে দাম কমে?", "যে পণ্যে দামের ধাপ আছে, সেখানে মোট পিস বাড়লে প্রতি পিসের দাম কমে। লগইন করলে ধাপগুলো দেখতে পাবেন।"],
    ["টাকা কখন দিতে হবে?", "মাল হাতে পেয়ে। পুরোটাই ক্যাশ অন ডেলিভারি।"],
  ] as [string, string][],
};
const nameOf = (s: Record<string, string>) => s.site_name || "ফেমিটেক্স বাংলাদেশ";
const tel = (s: Record<string, string>) => enNum(s.contact_phone).replace(/[^\d+]/g, "");

const Header = ({ s, q }: HeaderProps) => (
  <>
    <div class="fx-bar"><div class="fx-wrap"><span>{T.bar}</span>{tel(s) && <a href={`tel:${tel(s)}`}><Ui n="phone" size={15} /> {enNum(s.contact_phone)}</a>}</div></div>
    <header class="fx-head">
      <div class="fx-wrap fx-head-in">
        <a href="/" class="fx-logo">{s.logo ? <img src={imageUrl(s.logo)} alt={nameOf(s)} height="40" /> : nameOf(s)}</a>
        <form action="/search" class="fx-search" role="search"><input type="search" name="q" value={q ?? ""} placeholder="পণ্য খুঁজুন" aria-label="পণ্য খুঁজুন" maxlength={60} /><button aria-label="খুঁজুন"><Ui n="search" /></button></form>
        <a href={s._buyer ? "/account" : "/login"} class="fx-head-link"><Ui n="store" /><span>{s._buyer || "লগইন"}</span></a>
        <a href="/cart" class="fx-head-link" aria-label="কার্ট"><Ui n="cart" /><span class="fx-pc">কার্ট</span>{Number(s._cart_n) > 0 && <b>{bn(s._cart_n!)}</b>}</a>
      </div>
    </header>
  </>
);

const Footer = ({ s, nav, pages = [] }: FooterProps) => {
  const wa = waHref(s);
  return (
    <>
      <footer class="fx-foot">
        <div class="fx-wrap fx-foot-in">
          <div><b class="fx-logo">{nameOf(s)}</b><p>{T.bar}</p>{s.store_address && <p>{s.store_address}</p>}</div>
          <nav aria-label="পণ্য"><b>পণ্য</b>{nav.slice(0, 8).map((x) => <a href={`/c/${x.id}`}>{x.name}</a>)}<a href="/search">সব পণ্য</a></nav>
          <nav aria-label="দোকানদার"><b>দোকানদার</b><a href="/register">দোকান রেজিস্ট্রেশন</a><a href="/account">আমার অর্ডার</a>{pages.map((x) => <a href={x.href ?? `/page/${x.slug}`}>{x.title}</a>)}</nav>
          <div><b>যোগাযোগ</b>{tel(s) && <a href={`tel:${tel(s)}`}>{enNum(s.contact_phone)}</a>}{wa && <a href={wa} target="_blank" rel="noopener">WhatsApp</a>}{/^https:\/\//.test(s.facebook_page || "") && <a href={s.facebook_page} target="_blank" rel="noopener">ফেসবুক পেজ</a>}{s.store_email && <a href={`mailto:${s.store_email}`}>{s.store_email}</a>}</div>
        </div>
        <div class="fx-wrap fx-foot-end"><span>© {bn(new Date().getFullYear())} {nameOf(s)}</span><MadeBy /></div>
      </footer>
      <nav class="fx-tabs" aria-label="মোবাইল মেনু">
        <a href="/"><Ui n="home" /><span>হোম</span></a><a href="/search"><Ui n="grid" /><span>সব পণ্য</span></a>
        <a href="/cart"><Ui n="cart" /><span>কার্ট</span>{Number(s._cart_n) > 0 && <b>{bn(s._cart_n!)}</b>}</a><a href={s._buyer ? "/account" : "/login"}><Ui n="store" /><span>{s._buyer ? "আমার দোকান" : "লগইন"}</span></a>
      </nav>
    </>
  );
};

/** হিরোর ছবি: আসল অর্ডার শিট দেখতে যেমন (নমুনা সংখ্যা, দাম নেই) */
const SampleSheet = () => {
  const cells: [number, number][] = [[30, 6], [32, 12], [34, 24], [36, 24], [38, 12], [40, 6]];
  return (
    <div class="fx-sample" aria-hidden="true">
      <div class="fx-sample-top"><Art k="bra" size={44} /><span>অর্ডার শিট<small>নমুনা</small></span></div>
      <div class="fx-sample-grid">{cells.map(([size, n]) => <div><i>{bn(size)}</i><b>{bn(n)}</b></div>)}</div>
      <p>রং র‍্যান্ডম {[["কালো", "#1c1a1c"], ["স্কিন", "#e3b797"], ["মেরুন", "#6d1427"]].map(([c, hex]) => <span><em style={`background:${hex}`}></em>{c}</span>)}</p>
      <div class="fx-sample-end"><span>মোট</span><b>{bn(cells.reduce((t, x) => t + x[1], 0))} পিস</b></div>
    </div>
  );
};

const Home = ({ s, sections, buyer, rules }: HomeProps) => (
  <>
    <section class="fx-hero">
      <div class="fx-wrap fx-hero-in">
        <div>
          <h1>{buyer ? `${buyer.shop_name}, কী কী মাল লাগবে?` : T.h1}</h1>
          <p>{T.sub}</p>
          <div class="fx-row">{buyer ? <><a class="fx-btn fx-btn-gold" href="/search">সব পণ্য দেখুন</a><a class="fx-btn fx-btn-ghost" href="/account">আগের অর্ডার আবার দিন</a></> : <><a class="fx-btn fx-btn-gold" href="/register">দোকান রেজিস্টার করুন</a><a class="fx-btn fx-btn-ghost" href="/search">পণ্য দেখুন</a></>}</div>
        </div>
        <SampleSheet />
      </div>
    </section>
    {sections.length > 0 ? (
      <section class="fx-wrap fx-sec">
        <h2>কী কী পাওয়া যায়</h2>
        <div class="fx-cats">{sections.map(({ category: x, products }) => (
          <a href={`/c/${x.id}`}>{x.image ? <img src={imageUrl(x.image)} alt="" width="64" height="64" loading="lazy" /> : <Art k={artFor(x.name)} />}<span><b>{x.name}</b><small>{bn(products.length)} পণ্য</small></span></a>
        ))}</div>
      </section>
    ) : <section class="fx-wrap fx-sec"><div class="fx-empty"><p>পণ্য যোগ করা হচ্ছে। দোকান রেজিস্টার করে রাখতে পারেন।</p></div></section>}
    {/* ৪টার কম পণ্যের ক্যাটাগরিগুলো এক সারিতে মিলিয়ে, নইলে পিসিতে প্রতিটা সারি প্রায় ফাঁকা থাকে */}
    {sections.filter((x) => x.products.length >= 4).map(({ category: x, products }) => (
      <section class="fx-wrap fx-sec">
        <div class="fx-sec-head"><h2>{x.name}</h2>{products.length > 4 && <a href={`/c/${x.id}`}>সব {x.name}</a>}</div>
        <div class="fx-grid">{products.slice(0, 4).map((p) => <WholesaleCard p={p} rule={rules?.get(p.id)} buyer={buyer} cat={x.name} />)}</div>
      </section>
    ))}
    {sections.some((x) => x.products.length < 4) && (
      <section class="fx-wrap fx-sec">
        <div class="fx-sec-head"><h2>{sections.some((x) => x.products.length >= 4) ? "আরও পণ্য" : "পণ্য"}</h2><a href="/search">সব পণ্য</a></div>
        <div class="fx-grid">{sections.filter((x) => x.products.length < 4).flatMap((x) => x.products.map((p) => <WholesaleCard p={p} rule={rules?.get(p.id)} buyer={buyer} cat={x.category.name} />)).slice(0, 12)}</div>
      </section>
    )}
    <section class="fx-how"><div class="fx-wrap">
      <h2>অর্ডার যেভাবে হয়</h2>
      <ol>{T.steps.map(([a, b]) => <li><b>{a}</b><p>{b}</p></li>)}</ol>
    </div></section>
    <section class="fx-wrap fx-sec fx-faq"><h2>দোকানদারদের প্রশ্ন</h2>{T.faq.map(([a, b]) => <details><summary>{a}</summary><p>{b}</p></details>)}</section>
  </>
);

const views: CustomThemeViews = { Header, Footer, Home, Card: ({ p }) => <WholesaleCard p={p} /> };
export default views;
