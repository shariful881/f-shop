/**
 * sellxbd.com-এর বাকি পেজ: দাম, আমাদের সম্পর্কে, যোগাযোগ, শর্তাবলি, প্রাইভেসি, রিফান্ড নীতি, হেল্প সেন্টার।
 * উপরের মেনু আর নিচের ফুটার সব পাবলিক পেজে একই।
 */
import { cyclePrice, storageLabel, type Plan, type PlanKey } from "./plans";
import type { Child } from "hono/jsx";
import { bn, taka } from "../shop/lib/format";
import { HELP, HELP_CATS, type HelpArticle } from "./help";
import { PLATFORM_NAME } from "./views";
import { dateBn, type BlogPost } from "./blog";
import { sanitizeHtml } from "../shop/lib/sanitize";
import { Icon, type IconName } from "../shop/views/icons";

export type Fees = { plans: Record<PlanKey, Plan>; staff: number; trialDays: number; trialOrders: number; support: string; /** মাসিক প্যাকেজে সেটআপ করে দেওয়ার ফি (একবার); বছরে ফ্রি */ setup: number };

/** মূল সাইটের হেডার মেনু — বড় পর্দায় পাশাপাশি লিংক, মোবাইলে ☰ চাপলে নিচে খোলে (JS ছাড়া, <details>) */
const NAV: { href: string; label: string; icon: IconName; hint: string }[] = [
  { href: "/services", label: "ওয়েবসাইট সার্ভিস", icon: "globe", hint: "কাস্টম ওয়েবসাইট বানিয়ে দিই" },
  { href: "/pricing", label: "দাম", icon: "tag", hint: "প্ল্যান আর খরচের হিসাব" },
  { href: "/#ready", label: "ডেমো", icon: "store", hint: "রেডি দোকান ঘুরে দেখুন" },
  { href: "/help", label: "সাহায্য", icon: "life-buoy", hint: "হেল্প সেন্টার আর গাইড" },
];
export const PublicNav = () => (
  <>
    <div class="p-links">
      {NAV.map((n) => <a href={n.href} class="p-nav-link">{n.label}</a>)}
    </div>
    <a href="/signup" class="p-nav-cta"><Icon name="rocket" size="sm" /><span>দোকান খুলুন</span></a>
    <details class="p-menu">
      <summary aria-label="মেনু খুলুন"><Icon name="menu" class="p-menu-open" /><Icon name="x" class="p-menu-close" /></summary>
      <div class="p-menu-panel">
        {NAV.map((n) => (
          <a href={n.href} class="p-menu-item">
            <span class="p-menu-ic"><Icon name={n.icon} /></span>
            <span><b>{n.label}</b><small>{n.hint}</small></span>
            <Icon name="arrow-right" size="sm" class="p-menu-go" />
          </a>
        ))}
        <a href="/signup" class="p-menu-cta"><Icon name="rocket" size="sm" /> দোকান খুলুন</a>
      </div>
    </details>
  </>
);

export const SiteFooter = ({ support }: { support?: string }) => (
  <footer class="p-foot">
    <div class="wrap p-foot-grid">
      <div>
        <strong class="p-foot-logo">{PLATFORM_NAME}</strong>
        <p>বাংলাদেশের ফেসবুক আর অনলাইন সেলারদের জন্য নিজের দোকান — রেডি দোকান, ল্যান্ডিং পেজ, কুরিয়ার, ফেক অর্ডার আটকানো।</p>
        {support && <p>কল / WhatsApp: <a href={`tel:${support}`}>{bn(support)}</a></p>}
      </div>
      <nav>
        <b>{PLATFORM_NAME}</b>
        <a href="/pricing">দাম ও হিসাব</a>
        <a href="/#ready">ডেমো দোকান</a>
        <a href="/signup">দোকান খুলুন</a>
        <a href="/about">আমাদের সম্পর্কে</a>
      </nav>
      <nav>
        <b>সাহায্য</b>
        <a href="/help">হেল্প সেন্টার</a>
        <a href="/blog">ব্লগ</a>
        <a href="/help/open-shop">কীভাবে দোকান খুলবেন</a>
        <a href="/help/landing-page">ল্যান্ডিং পেজ বানানো</a>
        <a href="/contact">যোগাযোগ</a>
      </nav>
      <nav>
        <b>ওয়েবসাইট সার্ভিস</b>
        <a href="/services">সব সার্ভিস</a>
        <a href="/services/ecommerce-website">ই-কমার্স ওয়েবসাইট</a>
        <a href="/services/doctor-website">ডাক্তার ও ক্লিনিক</a>
        <a href="/services/local-business-website">লোকাল বিজনেস</a>
        <a href="/services/portfolio-website">পোর্টফোলিও</a>
        <a href="/services/news-portal-website">নিউজ পোর্টাল</a>
      </nav>
      <nav>
        <b>নীতিমালা</b>
        <a href="/terms">শর্তাবলি</a>
        <a href="/privacy">প্রাইভেসি নীতি</a>
        <a href="/refund">রিফান্ড নীতি</a>
      </nav>
    </div>
    <div class="wrap p-foot-copy">© {bn(new Date().getFullYear())} {PLATFORM_NAME} · সব অধিকার সংরক্ষিত</div>
  </footer>
);

const PageHero = (p: { kicker?: string; title: string; sub?: Child }) => (
  <section class="p-hero">
    <div class="wrap p-narrow">
      {p.kicker && <span class="p-kicker">{p.kicker}</span>}
      <h1>{p.title}</h1>
      {p.sub && <p>{p.sub}</p>}
    </div>
  </section>
);

/* ---------- দাম ---------- */
const PLAN_ORDER: PlanKey[] = ["small", "grow", "big"];
const perOrder = (n: number) => (Number.isInteger(n) ? bn(n) : n.toLocaleString("bn-BD"));

/** দামের পাতার পুরো ফিচার তালিকা — শুধু যা সত্যিই আছে; সব প্ল্যানে সব (তাই প্রতিটা সারিতে তিন ঘরেই ✓) */
export const FEATURE_GROUPS: { title: string; icon: IconName; items: string[] }[] = [
  { title: "দোকান ও ডিজাইন", icon: "store", items: [
    "রেডি দোকান — ২ মিনিটে চালু", "৪টা থিম, থিম লাইভ এডিটর (রং, ফন্ট, সেকশন)", "যত খুশি পণ্য, সাইজ/রং ভ্যারিয়েন্ট, একাধিক ছবি",
    "ক্যাটাগরি আর সাব-ক্যাটাগরি", "ল্যান্ডিং পেজ বিল্ডার আর রেডি টেমপ্লেট", "AI দিয়ে ল্যান্ডিং পেজ লেখা", "নিজের পেজ আর ব্লগ",
    "দোকান বাংলা আর ইংরেজি — দুই ভাষায়", "মোবাইলে দ্রুত, Cloudflare-এ হোস্টিং আর SSL", "SEO — sitemap, পণ্যের Google তথ্য",
  ] },
  { title: "অর্ডার সামলানো", icon: "shopping-cart", items: [
    "নতুন অর্ডারের শব্দ আর ফোনে নোটিফিকেশন", "অর্ডার এডিট — পণ্য যোগ/বাদ, ঠিকানা, ছাড়", "নিজে অর্ডার লেখা (ফোন/মেসেঞ্জারের অর্ডার)",
    "অসম্পূর্ণ অর্ডার — ফর্ম পূরণ করে ছেড়ে যাওয়া ক্রেতা", "অর্ডারে নোট, ফলো-আপ আর মনে করানো", "একসাথে অনেক অর্ডার কনফার্ম/শিপড",
    "ইনভয়েস আর স্টিকার প্রিন্ট", "অর্ডারে কল আর WhatsApp এক চাপে", "মোবাইলে অ্যাপের মতো প্যানেল",
  ] },
  { title: "ফেক অর্ডার আটকানো", icon: "shield-check", items: [
    "কুরিয়ার রিপোর্ট — ক্রেতা আগে কয়টা নিয়েছে, কয়টা ফেরত", "স্প্যাম ফিল্টার — একই ফোন/নেট থেকে বারবার অর্ডার আটকানো",
    "SellxBD-এর সব দোকানের মিলিত ফেক রেকর্ড", "ফেক অর্ডার ব্লক তালিকা (নম্বর)", "অগ্রিম পেমেন্ট চাওয়া (ঝুঁকির অর্ডারে)", "ফ্রড রিপোর্ট",
  ] },
  { title: "মার্কেটিং ও বিজ্ঞাপন", icon: "megaphone", items: [
    "Facebook Pixel + Conversions API", "Purchase গার্ড — শুধু কনফার্ম অর্ডারে Purchase", "Google Analytics (GA4), Tag Manager, TikTok Pixel",
    "Facebook/Google ক্যাটালগ ফিড", "কুপন আর ছাড়", "ক্রেতার রিভিউ (ছবিসহ)", "ভাসমান WhatsApp বাটন", "অ্যাড খরচ আর আসল লাভের হিসাব",
  ] },
  { title: "কুরিয়ার ও পেমেন্ট", icon: "truck", items: [
    "Steadfast, Pathao, RedX — এক ক্লিকে বুকিং", "কুরিয়ারের স্ট্যাটাস দেখা আর আপডেট", "ঢাকার ভিতরে/বাইরে আলাদা ডেলিভারি চার্জ, ফ্রি ডেলিভারির সীমা",
    "ক্যাশ অন ডেলিভারি", "bKash, Nagad, Rocket-এ অগ্রিম পেমেন্ট", "SMS — অর্ডার কনফার্মের মেসেজ",
  ] },
  { title: "স্টক, হিসাব ও রিপোর্ট", icon: "chart-column", items: [
    "স্টক গোনা — কনফার্মে কমে, বাতিলে ফেরে", "স্টক কম হলে সতর্কতা", "বিক্রি, অর্ডার আর পণ্যের রিপোর্ট", "আসল লাভ — খরচ, কুরিয়ার, অ্যাড বাদে",
    "ক্রেতার তালিকা আর আগের অর্ডার", "পুরো দোকানের ব্যাকআপ ডাউনলোড",
  ] },
  { title: "টিম, ডোমেইন ও সাপোর্ট", icon: "users", items: [
    "স্টাফের রোল — ম্যানেজার, অর্ডার স্টাফ", "অর্ডারে কে কী বদলেছে তার ইতিহাস", "নিজের ডোমেইন যুক্ত করা বা আমাদের থেকে কেনা",
    "সেটআপ: ৫টা পণ্য, লোগো, ব্যানার, একটা ল্যান্ডিং পেজ — বছরের প্যাকেজে ফ্রি", "লাইভ চ্যাট আর টিকেট সাপোর্ট, বাংলায়", "হেল্প সেন্টার আর ধাপে ধাপে গাইড",
  ] },
];

const Tick = () => <span class="ft-yes" aria-label="আছে"><Icon name="check" size="sm" /></span>;

/** সব ফিচারের তুলনা — উপরে সীমা (আসল পার্থক্য), নিচে ভাগে ভাগে ফিচার (সব প্ল্যানে ✓) */
const FeatureCompare = ({ f }: { f: Fees }) => {
  const P = PLAN_ORDER.map((k) => f.plans[k]);
  const limits: [string, (p: Plan) => Child][] = [
    ["মাসিক দাম", (p) => <b>{taka(p.price)}</b>],
    ["বছরে নিলে (১৫% ছাড়)", (p) => <>{taka(cyclePrice(p.price, 12))}<small>মাসে {taka(Math.round(cyclePrice(p.price, 12) / 12))}</small></>],
    ["মাসে কনফার্ম অর্ডার", (p) => <b>{bn(p.orders)}টা</b>],
    ["সীমার বেশি হলে প্রতি অর্ডার", (p) => <>৳{perOrder(p.extra)}</>],
    ["স্টাফ (মালিক ছাড়া)", (p) => <>{p.staff ? `${bn(p.staff)} জন` : "—"}</>],
    ["ছবির জায়গা", (p) => <>{storageLabel(p.storage)}</>],
    ["নিজের ডোমেইন", (p) => (p.domain ? <Tick /> : <>—</>)],
    ["দোকানের সেটআপ আমরা করে দিই", () => <><b class="ft-free">বছরে নিলে ফ্রি</b><small>মাসিকে {taka(f.setup)} (একবার)</small></>],
  ];
  const total = FEATURE_GROUPS.reduce((t, g) => t + g.items.length, 0);
  const Cols = () => <colgroup><col class="ft-c-name" /><col /><col /><col /></colgroup>;
  return (
    <section class="p-section p-soft" id="compare">
      <div class="wrap">
        <p class="p-kicker-c">তুলনা করুন</p>
        <h2 class="p-h2">কোন প্ল্যানে কী আছে — পরিষ্কার</h2>
        <p class="ft-lead"><Icon name="sparkles" size="sm" /> <b>সব প্ল্যানে সব {bn(total)}টা ফিচার।</b> ফেক অর্ডার আটকানো, কুরিয়ার রিপোর্ট, স্প্যাম ফিল্টার — ছোট দোকানেও পুরোটা, "বেসিক" করে আটকে রাখা নেই। পার্থক্য শুধু উপরের সীমায়।</p>
        <div class="ft">
          <div class="ft-head" aria-hidden="true">
            <span>ফিচার</span>
            {PLAN_ORDER.map((k) => <span class={k === "grow" ? "ft-pop" : ""}>{f.plans[k].name}{k === "grow" && <em>জনপ্রিয়</em>}</span>)}
          </div>
          <div class="ft-group ft-limits">
            <div class="ft-gtitle"><Icon name="sliders-horizontal" size="sm" /> প্ল্যানের সীমা</div>
            <table class="ft-table">
              <Cols />
              <thead class="sr-only"><tr><th>সীমা</th>{P.map((p) => <th>{p.name}</th>)}</tr></thead>
              <tbody>{limits.map(([label, cell]) => <tr><th scope="row">{label}</th>{P.map((p, i) => <td class={i === 1 ? "ft-pop" : ""}>{cell(p)}</td>)}</tr>)}</tbody>
            </table>
          </div>
          {FEATURE_GROUPS.map((g, gi) => (
            <details class="ft-group" open={gi < 2}>
              <summary class="ft-gtitle"><Icon name={g.icon} size="sm" /> {g.title} <small>{bn(g.items.length)}টা</small><Icon name="chevron-down" size="sm" class="ft-chev" /></summary>
              <table class="ft-table">
                <Cols />
                <thead class="sr-only"><tr><th>ফিচার</th>{P.map((p) => <th>{p.name}</th>)}</tr></thead>
                <tbody>{g.items.map((it) => <tr><th scope="row">{it}</th>{P.map((_, i) => <td class={i === 1 ? "ft-pop" : ""}><Tick /></td>)}</tr>)}</tbody>
              </table>
            </details>
          ))}
          <div class="ft-cta">
            {PLAN_ORDER.map((k) => <a href="/signup" class={`btn ${k === "grow" ? "btn-accent" : "btn-outline"}`}>{f.plans[k].name} নিন</a>)}
          </div>
        </div>
        <div class="ft-promise">
          <span class="ft-promise-ico"><Icon name="shield-check" /></span>
          <div>
            <h3>আমাদের প্রতিশ্রুতি</h3>
            <p>বছরের প্যাকেজে দোকানের পুরো সেটআপ ফ্রি · কোনো চুক্তি নেই, যে মাসে চান সে মাসে প্যাকেজ · ফেক বা বাতিল অর্ডার গোনা হয় না · সমস্যা হলে প্যানেল থেকেই বাংলায় লাইভ সাপোর্ট · আপনার দোকানের সব তথ্য যখন খুশি ডাউনলোড করতে পারবেন।</p>
          </div>
        </div>
      </div>
    </section>
  );
};

export const PricingPage = ({ f }: { f: Fees }) => (
  <>
    <PageHero kicker="দাম ও হিসাব" title="সব প্ল্যানে সব ফিচার — শুধু অর্ডারের সংখ্যায় পার্থক্য"
      sub={`মাসে ${taka(f.plans.small.price)} থেকে। বছরে নিলে ১৫% ছাড়, আর দোকানের পুরো সেটআপ আমরা করে দিই — ফ্রি। ফেক বা বাতিল অর্ডার গোনা হয় না।`} />
    <section class="p-section">
      <div class="wrap">
        <h2 class="p-h2">প্ল্যান ও মাসিক দাম</h2>
        <div class="p-plans">
          {PLAN_ORDER.map((k) => {
            const pl = f.plans[k];
            return (
              <div class={`p-plan${k === "grow" ? " p-plan-pop" : ""}`}>
                {k === "grow" && <span class="p-badge">জনপ্রিয়</span>}
                <h3>{pl.name}</h3>
                <small class="p-plan-for">{pl.for}</small>
                <div class="p-price-row"><b>{taka(pl.price)}</b><span>/ মাস</span></div>
                {pl.price > 0 && <p class="p-yearly">বছরে নিলে <b>{taka(cyclePrice(pl.price, 12))}</b> <s>{taka(pl.price * 12)}</s> <span>১৫% ছাড়</span> <span class="p-setup-free">+ সেটআপ ফ্রি</span></p>}
                <ul class="p-ticks">
                  <li>মাসে <b>{bn(pl.orders)}টা</b> কনফার্ম অর্ডার</li>
                  <li>এর বেশি হলে প্রতি অর্ডারে ৳{perOrder(pl.extra)}</li>
                  <li>ছবির জায়গা {storageLabel(pl.storage)}</li>
                  <li>{pl.staff ? `মালিক + ${bn(pl.staff)} জন স্টাফ` : "মালিকের অ্যাকাউন্ট"}</li>
                  <li>{pl.domain ? "নিজের ডোমেইন (yourshop.com)" : "ফ্রি সাবডোমেইন (shop.sellxbd.com)"}</li>
                </ul>
                <a href="/signup" class={`btn btn-block ${k === "grow" ? "btn-accent" : "btn-outline"}`}>এই প্যাকেজে শুরু করুন</a>
              </div>
            );
          })}
        </div>
        <div class="p-price-grid p-price-grid-2">
          <div class="p-price-card">
            <h3>সব প্ল্যানে যা আছে</h3>
            <ul class="p-ticks">
              <li>রেডি দোকান, ৪টা থিম, ল্যান্ডিং পেজ বিল্ডার</li>
              <li>ফেক অর্ডার আটকানো, কুরিয়ার রিপোর্ট, স্প্যাম ফিল্টার</li>
              <li>Facebook Pixel + Conversions API</li>
              <li>Steadfast, Pathao, RedX — এক ক্লিকে বুকিং</li>
              <li>২৪ ঘণ্টা লাইভ চ্যাট সাপোর্ট</li>
            </ul>
            <a href="#compare" class="p-link-more">সব ফিচারের তুলনা দেখুন <Icon name="chevron-down" size="sm" /></a>
          </div>
          <div class="p-price-card">
            <h3>কীভাবে কাটে</h3>
            <ul class="p-plain">
              <li>আগে bKash, Nagad বা DBBL ব্যাংকে রিচার্জ — প্ল্যানের টাকা বিলের দিন কাটে।</li>
              <li>প্যাকেজে প্রতি অর্ডার ৳২–৩ — বড় প্যাকেজে সস্তা। সীমার পরে প্রতি অর্ডার ৳{bn(f.plans.small.extra)}/{bn(f.plans.grow.extra)}/{bn(f.plans.big.extra)}, মাস শেষে একবারে।</li>
              <li>সীমার ৮০% হলে আর শেষ হলে প্যানেলে আর ফোনে জানানো হয়।</li>
              <li>১ বছরের প্যাকেজে ১৫% ছাড়, ৬ মাসে ১০% ছাড়।</li>
              <li>বিলের দিন ব্যালেন্স না থাকলে {bn(3)} দিন সময় পাবেন, তারপর রিচার্জ না হওয়া পর্যন্ত নতুন অর্ডার বন্ধ।</li>
              <li>প্ল্যানের বাইরের স্টাফ ৳{bn(f.staff)}/মাস। প্রতিটা চার্জের হিসাব প্যানেলে।</li>
            </ul>
          </div>
          <div class="p-price-card p-calc" data-calc data-plans={JSON.stringify(PLAN_ORDER.map((k) => ({ n: f.plans[k].name, p: f.plans[k].price, o: f.plans[k].orders, e: f.plans[k].extra })))}>
            <h3>আমার কোন প্ল্যান লাগবে?</h3>
            <label>মাসে কনফার্ম অর্ডার <input type="number" min="0" max="100000" value="150" data-calc-orders /></label>
            <p class="p-calc-out">সবচেয়ে সস্তা: <b data-calc-plan>{f.plans.small.name}</b> — <b data-calc-total>৳{bn(f.plans.small.price)}</b> / মাস</p>
            <small>অর্ডারপ্রতি মাত্র <span data-calc-per>৳{(Math.round((f.plans.small.price / f.plans.small.orders) * 100) / 100).toLocaleString("bn-BD")}</span></small>
          </div>
        </div>
      </div>
    </section>
    <FeatureCompare f={f} />
    <section class="p-section">
      <div class="wrap p-narrow p-prose">
        <h2>ই-কমার্স ওয়েবসাইট বানাতে কী কী খরচ হয়?</h2>
        <p>নিজে বা ডেভেলপার দিয়ে ই-কমার্স ওয়েবসাইট বানালে খরচ শুধু একবারের নয় — প্রতি বছর ডোমেইন আর হোস্টিং নবায়ন, প্লাগইন/থিমের লাইসেন্স, নিরাপত্তা আপডেট, সাইট ধীর বা হ্যাক হলে ঠিক করা, কুরিয়ার আর Pixel জোড়া লাগানোর কাজ — সবকিছুর জন্য আলাদা টাকা আর সময় লাগে।</p>
        <p>{PLATFORM_NAME}-এ এগুলো এক প্ল্যানের মধ্যে: হোস্টিং, নিরাপত্তা, আপডেট, কুরিয়ার, ফেক অর্ডার আটকানো — আলাদা কিছু কিনতে হয় না। শুধু নিজের ডোমেইন (yourshop.com) চাইলে সেটা আপনি যেকোনো জায়গা থেকে কিনবেন।</p>
        <table class="p-table">
          <thead><tr><th>খরচের খাত</th><th>নিজে/ডেভেলপার দিয়ে বানালে</th><th>{PLATFORM_NAME}</th></tr></thead>
          <tbody>
            <tr><td>সাইট বানানো</td><td>ডেভেলপারের ফি বা নিজের অনেক সময়</td><td>২ মিনিটে রেডি দোকান</td></tr>
            <tr><td>হোস্টিং ও স্পিড</td><td>আলাদা কিনতে হয়, প্রতি বছর নবায়ন</td><td>প্ল্যানের মধ্যে, Cloudflare-এ</td></tr>
            <tr><td>নিরাপত্তা ও আপডেট</td><td>নিজের দায়িত্ব</td><td>আমরা করি</td></tr>
            <tr><td>কুরিয়ার (Steadfast/Pathao/RedX)</td><td>আলাদা প্লাগইন বা কোড</td><td>বিল্ট-ইন</td></tr>
            <tr><td>ফেক অর্ডার আটকানো</td><td>সাধারণত থাকে না</td><td>বিল্ট-ইন</td></tr>
            <tr><td>Pixel + Conversions API</td><td>আলাদা সেটআপ</td><td>আইডি বসালেই চালু</td></tr>
            <tr><td>সাপোর্ট</td><td>ডেভেলপারের সময়মতো</td><td>২৪ ঘণ্টা, বাংলায়</td></tr>
          </tbody>
        </table>
      </div>
    </section>
    <section class="p-section">
      <div class="wrap p-narrow">
        <h2 class="p-h2">দাম নিয়ে সাধারণ প্রশ্ন</h2>
        <div class="p-faq">
          {[
            ["ফ্রি প্ল্যান বা ট্রায়াল আছে?", `না। প্যাকেজ মাসে ${taka(f.plans.small.price)} থেকে, বছরের প্যাকেজ নিলে দোকানের সেটআপ — ৫টা পণ্য, লোগো, ব্যানার আর একটা ল্যান্ডিং পেজ — আমরা ফ্রিতে করে দিই। কেনার আগে রেডি দোকানগুলো দেখে নিন; দোকান খুলে প্যানেলও সাজিয়ে দেখতে পারেন, প্যাকেজ চালু হলে অর্ডার নেওয়া শুরু হয়।`],
            ["সেটআপ কি সবার জন্য ফ্রি?", `বছরের প্যাকেজ নিলে পুরো সেটআপ আমরা ফ্রিতে করে দিই। মাসিক প্যাকেজে দোকান নিজে সাজিয়ে নেবেন — প্যানেল সহজ, গাইডও আছে। মাসিকেও আমাদের দিয়ে সেটআপ করাতে চাইলে একবারের সেটআপ ফি ${taka(f.setup)}, মাসিক প্যাকেজের টাকার সাথে।`],
            ["সেটআপে কী কী করে দেবেন?", "৫টা পণ্য যোগ (ছবি, দাম, বিবরণসহ), দোকানের লোগো, ব্যানার আর একটা ল্যান্ডিং পেজ বানিয়ে দেব — যাতে প্রথম দিন থেকেই বিজ্ঞাপন চালিয়ে অর্ডার নিতে পারেন। বাকি পণ্য পরে নিজেই একইভাবে যোগ করতে পারবেন।"],
            ["টাকা কীভাবে দেব?", "bKash, Nagad বা DBBL ব্যাংকে রিচার্জ। প্ল্যানের টাকা বিলের দিন ব্যালেন্স থেকে কাটে, প্রতিটা হিসাব প্যানেলে দেখা যায়।"],
            ["সীমার বেশি অর্ডার হলে?", `প্রতি কনফার্ম অর্ডারে বাড়তি ৳${bn(f.plans.small.extra)}/${bn(f.plans.grow.extra)}/${bn(f.plans.big.extra)} (প্ল্যান অনুযায়ী), মাস শেষে একবারে। সীমার ৮০% আর ১০০% হলে আগেই জানানো হয়। ফেক বা বাতিল অর্ডার গোনা হয় না।`],
            ["মাঝপথে প্ল্যান বদলানো যায়?", "হ্যাঁ। বড় প্ল্যান নিলে এখনই চালু হয়, আগের প্ল্যানের না-ব্যবহৃত টাকা বাদ যায়। ছোট প্ল্যানে গেলে পরের বিলের দিন থেকে।"],
            ["ডোমেইনের দাম কি প্ল্যানে আছে?", "না। সব প্যাকেজে নিজের ডোমেইন যুক্ত করা যায়; ডোমেইন আপনি কিনবেন (চাইলে আমাদের থেকেই)। ডোমেইন না থাকলে ফ্রি সাবডোমেইন।"],
          ].map(([q, a]) => <details><summary>{q}</summary><p>{a}</p></details>)}
        </div>
        <p class="p-muted-note">টাকা ফেরতের নিয়ম: <a href="/refund">রিফান্ড নীতি</a> · আরও প্রশ্ন: <a href="/help/billing">বিলিং গাইড</a> বা <a href="/contact">যোগাযোগ</a></p>
      </div>
    </section>
    <script dangerouslySetInnerHTML={{ __html: `(function(){var b=document.querySelector("[data-calc]");if(!b)return;var P=JSON.parse(b.dataset.plans),i=b.querySelector("[data-calc-orders]"),t=b.querySelector("[data-calc-total]"),pl=b.querySelector("[data-calc-plan]"),p=b.querySelector("[data-calc-per]");function f(n){return n.toLocaleString("bn-BD")}function go(){var n=Math.max(0,Math.min(100000,parseInt(i.value||"0",10)||0)),best=null;P.forEach(function(x){var c=x.p+Math.ceil(Math.round(Math.max(0,n-x.o)*x.e*100)/100);if(!best||c<best.c)best={n:x.n,c:c};});pl.textContent=best.n;t.textContent="৳"+f(best.c);p.textContent=n?"৳"+f(Math.round(best.c/n*100)/100):"—";}i.addEventListener("input",go);go();})();` }} />
  </>
);

export const AboutPage = ({ f }: { f: Fees }) => (
  <>
    <PageHero kicker="আমাদের সম্পর্কে" title="ফেসবুক সেলারদের জন্য, ফেসবুক সেলারদের হাতে বানানো" />
    <section class="p-section">
      <div class="wrap p-narrow p-prose">
        <p>{PLATFORM_NAME} বানানো হয়েছে বাংলাদেশের অনলাইন সেলারদের প্রতিদিনের সমস্যা মাথায় রেখে — ফেক অর্ডার, ফেরত পার্সেল, বিজ্ঞাপনের টাকা নষ্ট আর ওয়েবসাইট বানানোর ঝামেলা।</p>
        <p>আমরা নিজেরাও ফেসবুকে পণ্য বিক্রি করি। তাই যে জিনিসগুলো দরকার — ক্যাশ অন ডেলিভারি, কুরিয়ার, ঠিকমতো পিক্সেল, এক পণ্যের ল্যান্ডিং পেজ — সেগুলোই আগে বানিয়েছি, সহজ বাংলায়।</p>
        <h2>আমরা যা মেনে চলি</h2>
        <ul>
          <li>সহজ দাম: শুধু কনফার্ম অর্ডারে চার্জ, লুকানো খরচ নেই।</li>
          <li>আপনার দোকানের তথ্য আপনার — আলাদা ডাটাবেসে, অন্য কেউ দেখে না।</li>
          <li>বাংলায় সাপোর্ট, ২৪ ঘণ্টা।</li>
        </ul>
        <p><a href="/contact">যোগাযোগ করুন</a> · <a href="/signup">দোকান খুলুন</a></p>
        {f.support && <p>কল / WhatsApp: <a href={`tel:${f.support}`}>{bn(f.support)}</a></p>}
      </div>
    </section>
  </>
);

export const ContactPage = ({ f }: { f: Fees }) => (
  <>
    <PageHero kicker="যোগাযোগ" title="আমরা সাহায্য করতে প্রস্তুত" sub="দোকান খোলা, দাম বা যেকোনো প্রশ্ন — যেভাবে সুবিধা।" />
    <section class="p-section">
      <div class="wrap p-contact-grid">
        {f.support ? (
          <>
            <a class="p-contact-card" href={`tel:${f.support}`}><b>ফোন</b><span>{bn(f.support)}</span><small>সরাসরি কল করুন</small></a>
            <a class="p-contact-card" href={`https://wa.me/88${f.support}`} target="_blank" rel="noopener"><b>WhatsApp</b><span>{bn(f.support)}</span><small>মেসেজ দিন</small></a>
          </>
        ) : null}
        <a class="p-contact-card" href="/help"><b>হেল্প সেন্টার</b><span>{bn(HELP.length)}টা গাইড</span><small>ধাপে ধাপে বাংলায়</small></a>
        <div class="p-contact-card"><b>দোকানদার?</b><span>প্যানেলের সাপোর্ট</span><small>প্যানেলের কোণে "সাপোর্ট" — লাইভ চ্যাট আর টিকেট, ২৪ ঘণ্টা</small></div>
      </div>
    </section>
  </>
);

/* ---------- নীতিমালা ---------- */
const UPDATED = "১৫ নভেম্বর ২০২৬";
const Legal = (p: { title: string; children?: Child }) => (
  <>
    <PageHero kicker="নীতিমালা" title={p.title} sub={`সর্বশেষ হালনাগাদ: ${UPDATED}`} />
    <section class="p-section"><div class="wrap p-narrow p-prose">{p.children}</div></section>
  </>
);

export const TermsPage = ({ f }: { f: Fees }) => (
  <Legal title="শর্তাবলি">
    <p>{PLATFORM_NAME}-এ দোকান খুললে বা ব্যবহার করলে আপনি নিচের শর্তগুলো মেনে নিচ্ছেন।</p>
    <h2>১. সেবা</h2>
    <p>{PLATFORM_NAME} দোকানদারকে অনলাইন দোকান, ল্যান্ডিং পেজ আর অর্ডার সামলানোর সফটওয়্যার দেয়। পণ্য, দাম, ডেলিভারি আর ক্রেতার সাথে লেনদেনের দায়িত্ব দোকানদারের নিজের।</p>
    <h2>২. অ্যাকাউন্ট</h2>
    <ul>
      <li>সঠিক নাম, মোবাইল আর ইমেইল দিয়ে অ্যাকাউন্ট খুলতে হবে।</li>
      <li>পাসওয়ার্ড গোপন রাখা আর স্টাফের কাজের দায়িত্ব দোকানদারের।</li>
    </ul>
    <h2>৩. চার্জ ও রিচার্জ</h2>
    <ul>
      <li>৩ ডিসেম্বর ২০২৬ থেকে ফ্রি প্ল্যান বা ফ্রি ট্রায়াল নেই। দোকান খুলে প্যানেল সাজানো যায়, প্যাকেজ চালু হলে অর্ডার নেওয়া শুরু হয়। বছরের প্যাকেজে দোকানের প্রথম সেটআপ SellxBD টিম বিনা খরচে করে দেয়; মাসিক প্যাকেজে দোকানদার নিজে সাজান, অথবা একবারের সেটআপ ফি ({taka(f.setup)}) দিয়ে SellxBD টিমকে দিয়ে করাতে পারেন।</li>
      <li>প্ল্যান: ছোট দোকান ({taka(f.plans.small.price)}/মাস), বাড়ন্ত ({taka(f.plans.grow.price)}/মাস), বড় ব্র্যান্ড ({taka(f.plans.big.price)}/মাস)। প্রতিটা প্ল্যানে মাসে নির্দিষ্ট সংখ্যক কনফার্ম অর্ডার; বেশি হলে মাস শেষে বাড়তি অর্ডারের চার্জ। প্ল্যানের বাইরের স্টাফ ৳{bn(f.staff)}/মাস।</li>
      <li>প্ল্যানের টাকা বিলের দিন আগে রিচার্জ করা ব্যালেন্স থেকে কাটে। ব্যালেন্স না থাকলে ৩ দিন পর্যন্ত অর্ডার চলে, তারপর রিচার্জ না হওয়া পর্যন্ত নতুন অর্ডার নেওয়া বন্ধ থাকে (দোকান দেখা যায়)। রিচার্জ হলে প্যাকেজ নিজে থেকে আবার চালু হয়।</li>
      <li>ফেক বা বাতিল অর্ডার গোনা হয় না। দাম বদলালে অন্তত ৩০ দিন আগে জানানো হবে।</li>
      <li>প্রতিটা প্ল্যানে ছবির জায়গার সীমা আছে (ছোট দোকান {storageLabel(f.plans.small.storage)}, বাড়ন্ত {storageLabel(f.plans.grow.storage)}, বড় ব্র্যান্ড {storageLabel(f.plans.big.storage)}); সীমা শেষ হলে নতুন ছবি রাখা যায় না, বাকি সব চলে।</li>
      <li>প্যাকেজ চালু নেই এমন দোকান ৩০ দিন ব্যবহার না হলে (প্যানেলে ঢোকা বা কনফার্ম অর্ডার নেই) আর বন্ধ করা দোকান ৩০ দিন পরে — দোকানের সব তথ্য স্থায়ীভাবে মুছে যায়, ফেরানো যায় না। ৭ দিন আর ১ দিন আগে প্যানেলের নোটিফিকেশনে জানানো হয়।</li>
      <li>ব্যালেন্স মাইনাস হলে (যেমন বাড়তি অর্ডারের চার্জে) ৩ দিন পর নতুন অর্ডার নেওয়া বন্ধ হয়; রিচার্জ করলে আবার চালু।</li>
      <li>সব দোকানের ফুটারে ছোট করে "SellxBD দিয়ে তৈরি" লেখা থাকে।</li>
    </ul>
    <h2>৪. যা বিক্রি করা যাবে না</h2>
    <p>বাংলাদেশের আইনে নিষিদ্ধ পণ্য, নকল বা চোরাই পণ্য, মাদক, অস্ত্র, প্রতারণামূলক অফার বা অন্যের ট্রেডমার্ক/ছবি অনুমতি ছাড়া ব্যবহার করা যাবে না। এমন হলে দোকান সাময়িক বা স্থায়ীভাবে বন্ধ করা হতে পারে।</p>
    <h2>৫. দায়</h2>
    <p>আমরা সেবা সবসময় চালু রাখার চেষ্টা করি, তবে ইন্টারনেট, কুরিয়ার, SMS বা Facebook-এর মতো বাইরের সেবার সমস্যার জন্য দায়ী নই। নিজের দরকারি তথ্যের (পণ্য, অর্ডার) কপি নিজের কাছে রাখার পরামর্শ দেওয়া হয়।</p>
    <h2>৬. বন্ধ করা</h2>
    <p>দোকানদার যেকোনো সময় সেবা বন্ধ করতে পারেন। নিয়ম ভাঙলে আমরা আগে জানিয়ে দোকান বন্ধ করতে পারি।</p>
    <p>প্রশ্ন থাকলে <a href="/contact">যোগাযোগ করুন</a>।</p>
  </Legal>
);

export const PrivacyPage = () => (
  <Legal title="প্রাইভেসি নীতি">
    <p>এই নীতি জানায় {PLATFORM_NAME} কোন তথ্য রাখে, কেন রাখে আর কীভাবে সুরক্ষিত রাখে।</p>
    <h2>দোকানদারের তথ্য</h2>
    <p>নাম, মোবাইল, ইমেইল, দোকানের তথ্য আর রিচার্জের হিসাব — শুধু সেবা চালাতে, বিল করতে আর সাপোর্ট দিতে। পাসওয়ার্ড এনক্রিপ্ট করে রাখা হয়, আমরাও দেখতে পাই না।</p>
    <h2>ক্রেতার তথ্য</h2>
    <p>দোকানের ক্রেতারা অর্ডারের সময় যে নাম, মোবাইল আর ঠিকানা দেন, তা সেই দোকানের নিজের আলাদা ডাটাবেসে থাকে। এই তথ্যের মালিক দোকানদার; অন্য কোনো দোকান তা দেখতে পায় না। ফেক অর্ডার আটকাতে ডিভাইস আর IP-এর মতো কিছু তথ্যও রাখা হয়।</p>
    <p>ফেক অর্ডার আর ফেরত কমাতে প্রতিটা অর্ডারের শুধু ফল (ডেলিভারি, ফেরত, বাতিল বা ফেক) সব দোকানের মিলিত রেকর্ডে যায়। সেখানে মোবাইল নম্বর সরাসরি থাকে না, গোপন কোডে (হ্যাশ) থাকে; নাম, ঠিকানা বা কোন দোকান — কিছুই থাকে না, দেখানোও হয় না। দোকানদার চাইলে কুরিয়ার সেটিংস থেকে এটা বন্ধ করতে পারেন।</p>
    <p>ক্রেতা অর্ডার ফর্মে মোবাইল নম্বর লিখে অর্ডার না করলে, দোকানদার ফোন করে সাহায্য করতে পারেন — তাই ফর্মে লেখা নাম, নম্বর আর ঠিকানা সেই দোকানের ডাটাবেসে সর্বোচ্চ ৩০ দিন থাকে।</p>
    <h2>কাদের সাথে শেয়ার হয়</h2>
    <ul>
      <li>দোকানদার যে সেবা চালু করেন শুধু সেগুলোতে: কুরিয়ার (পার্সেল বুকিং), SMS গেটওয়ে, Facebook/Google/TikTok (বিজ্ঞাপন মাপা)।</li>
      <li>সাইট চলে Cloudflare-এর সার্ভারে।</li>
      <li>আমরা কারো তথ্য বিক্রি করি না।</li>
    </ul>
    <h2>সুরক্ষা</h2>
    <p>পুরো সাইট https-এ চলে, প্রতিটা দোকানের তথ্য আলাদা থাকে, আর প্যানেলে ঢুকতে লগইন লাগে।</p>
    <h2>কতদিন তথ্য রাখা হয়</h2>
    <p>প্যাকেজ চালু নেই এমন দোকান ৩০ দিন ব্যবহার না হলে (প্যানেলে ঢোকা বা কনফার্ম অর্ডার নেই), আর বন্ধ করা দোকান ৩০ দিন পরে — দোকানের সব তথ্য (পণ্য, ছবি, অর্ডার, ক্রেতার তথ্য) স্থায়ীভাবে মুছে ফেলা হয়। থাকে শুধু দোকানদারের নাম, দোকানের নাম, ফোন, ইমেইল, কোন প্ল্যান নেওয়া ছিল, তারিখগুলো আর টাকার লেনদেনের হিসাব।</p>
    <h2>আপনার অধিকার</h2>
    <p>নিজের তথ্য দেখা, ঠিক করা বা দোকান বন্ধ করে তথ্য মুছে ফেলার অনুরোধ করতে পারেন — <a href="/contact">যোগাযোগ করুন</a>।</p>
  </Legal>
);

export const RefundPage = () => (
  <Legal title="রিফান্ড নীতি">
    <ul>
      <li>প্যাকেজ চালু হওয়ার আগে রিচার্জ করা টাকা পুরোটাই ফেরত চাওয়া যায় (bKash/Nagad-এর খরচ বাদে)।</li>
      <li>রিচার্জ করা টাকা থেকে শুধু প্ল্যানের দাম, সীমার বেশি অর্ডার আর বাড়তি স্টাফের চার্জ কাটে। ফেক বা বাতিল অর্ডার গোনা হয় না।</li>
      <li>মাঝপথে বড় প্ল্যানে গেলে আগের প্ল্যানের না-ব্যবহৃত টাকা বাদ দিয়ে হিসাব হয়; বেশি থাকলে ব্যালেন্সে ফেরত যায় — কোনো টাকা হারায় না। ছোট প্ল্যানে নামা পরের বিলের দিন থেকে।</li>
      <li>ভুল করে চার্জ কাটলে জানালে যাচাই করে ব্যালেন্সে ফেরত দেওয়া হয়।</li>
      <li>দোকান বন্ধ করলে ব্যবহার না হওয়া ব্যালেন্স ফেরতের অনুরোধ করতে পারেন — বন্ধের ৩০ দিনের মধ্যে, bKash/Nagad-এর খরচ বাদে।</li>
      <li>ভুল Transaction ID দিলে বা টাকা অন্য নম্বরে পাঠালে আমাদের কাছে না এলে আমরা দায়ী নই।</li>
    </ul>
    <p>রিফান্ডের জন্য প্যানেলের সাপোর্ট থেকে টিকেট দিন বা <a href="/contact">যোগাযোগ করুন</a>।</p>
  </Legal>
);

/* ---------- হেল্প সেন্টার ---------- */
export const HelpIndexPage = ({ q }: { q: string }) => {
  const query = q.trim().toLowerCase();
  const list = query ? HELP.filter((a) => (a.title + a.summary + a.steps.join(" ")).toLowerCase().includes(query)) : HELP;
  return (
    <>
      <PageHero kicker="হেল্প সেন্টার" title="কীভাবে করবেন? — ধাপে ধাপে" sub={`${bn(HELP.length)}টা ছোট গাইড, সহজ বাংলায়।`} />
      <section class="p-section">
        <div class="wrap">
          <form method="get" action="/help" class="p-help-search">
            <input type="search" name="q" value={q} placeholder="কী জানতে চান? যেমন: কুরিয়ার, ল্যান্ডিং, পিক্সেল" />
            <button class="btn btn-primary">খুঁজুন</button>
          </form>
          {query && !list.length && <p class="center muted">কিছু পাওয়া যায়নি। <a href="/contact">সরাসরি জিজ্ঞেস করুন</a>।</p>}
          {HELP_CATS.map((cat) => {
            const items = list.filter((a) => a.cat === cat);
            return items.length ? (
              <div class="p-help-cat">
                <h2>{cat}</h2>
                <div class="p-help-grid">
                  {items.map((a) => <a href={`/help/${a.slug}`} class="p-help-card"><b>{a.title}</b><span>{a.summary}</span></a>)}
                </div>
              </div>
            ) : null;
          })}
        </div>
      </section>
    </>
  );
};

export const HelpArticlePage = ({ a }: { a: HelpArticle }) => {
  const related = HELP.filter((x) => x.cat === a.cat && x.slug !== a.slug).slice(0, 4);
  return (
    <>
      <section class="p-hero p-hero-sm">
        <div class="wrap p-narrow">
          <a href="/help" class="p-back">← হেল্প সেন্টার</a>
          <span class="p-kicker">{a.cat}</span>
          <h1>{a.title}</h1>
          <p>{a.summary}</p>
        </div>
      </section>
      <section class="p-section">
        <div class="wrap p-narrow p-prose">
          <h2>ধাপে ধাপে</h2>
          <ol class="p-steps">{a.steps.map((s) => <li>{s}</li>)}</ol>
          {a.tips?.length ? (
            <div class="p-tip"><b>খেয়াল রাখুন</b><ul>{a.tips.map((t) => <li>{t}</li>)}</ul></div>
          ) : null}
          {a.admin && <p class="muted">প্যানেলে এই পেজ: <code>{a.admin}</code></p>}
          <div class="p-help-more">
            <p>এখনো বুঝতে সমস্যা? প্যানেলের কোণে <b>সাপোর্ট</b> চাপুন বা <a href="/contact">যোগাযোগ করুন</a>।</p>
          </div>
          {related.length > 0 && (
            <>
              <h2>আরও দেখুন</h2>
              <ul>{related.map((x) => <li><a href={`/help/${x.slug}`}>{x.title}</a></li>)}</ul>
            </>
          )}
        </div>
      </section>
    </>
  );
};

/** ভুল লিংক (৪০৪) — মেনু আর ফুটারসহ, যাতে মানুষ পথ খুঁজে পায় */
export const PlatformNotFoundPage = () => (
  <>
    <PageHero kicker="৪০৪" title="পেজটা পাওয়া যায়নি" sub="লিংকটা হয়তো ভুল, অথবা পেজটা সরানো হয়েছে।" />
    <section class="p-section"><div class="wrap p-narrow p-prose">
      <p class="nf-links"><a class="btn btn-primary" href="/">হোম পেজ</a> <a class="btn" href="/help">হেল্প সেন্টার</a> <a class="btn" href="/pricing">দাম</a></p>
    </div></section>
  </>
);


/* ---------- ব্লগ ---------- */
export const BlogIndexPage = ({ posts }: { posts: BlogPost[] }) => (
  <>
    <PageHero kicker="ব্লগ" title="অনলাইনে বিক্রির টিপস" sub="ফেসবুক সেলারদের জন্য সহজ বাংলায় — অর্ডার, অ্যাড, কুরিয়ার আর লাভ।" />
    <section class="p-section">
      <div class="wrap p-narrow">
        {posts.length === 0 ? <p class="muted">শিগগির নতুন লেখা আসছে।</p> : (
          <div class="p-blog-list">
            {posts.map((x) => (
              <article class="p-blog-card">
                {x.cover_image && <a href={`/blog/${x.slug}`} class="p-blog-cover"><img src={x.cover_image} alt={x.title} width={1200} height={630} loading="lazy" decoding="async" /></a>}
                <small class="muted">{dateBn(x.published_at)}</small>
                <h2><a href={`/blog/${x.slug}`}>{x.title}</a></h2>
                <p>{x.excerpt}</p>
                <a href={`/blog/${x.slug}`} class="p-link">পুরোটা পড়ুন →</a>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  </>
);

export const BlogPostPage = ({ post, more }: { post: BlogPost; more: BlogPost[] }) => (
  <>
    <section class="p-hero p-hero-sm">
      <div class="wrap p-narrow">
        <a href="/blog" class="p-back">← ব্লগ</a>
        <h1>{post.title}</h1>
        <p class="muted p-byline">
          <span>লিখেছেন {post.author_name || "SellxBD টিম"}</span> · <time datetime={(post.published_at || post.created_at).slice(0, 10)}>{dateBn(post.published_at)}</time>
          {post.published_at && post.updated_at.slice(0, 10) > post.published_at.slice(0, 10) && <> · আপডেট <time datetime={post.updated_at.slice(0, 10)}>{dateBn(post.updated_at)}</time></>}
        </p>
      </div>
    </section>
    {post.cover_image && <div class="wrap p-narrow p-post-cover"><img src={post.cover_image} alt={post.title} width={1200} height={630} fetchpriority="high" decoding="async" /></div>}
    <section class="p-section">
      <article class="wrap p-narrow p-prose" dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.body_html) }} />
      <div class="wrap p-narrow">
        <div class="p-tip"><b>নিজের অনলাইন দোকান খুলুন</b><p>কোড ছাড়া কয়েক মিনিটে — অর্ডার, কুরিয়ার, ফেক অর্ডার ব্লক সব এক জায়গায়। <a href="/signup">ফ্রি শুরু করুন →</a> · <a href="/help">ধাপে ধাপে গাইড</a> · <a href="/pricing">দাম</a></p></div>
        {more.length > 0 && <><h2>আরও পড়ুন</h2><ul>{more.map((x) => <li><a href={`/blog/${x.slug}`}>{x.title}</a></li>)}</ul></>}
      </div>
    </section>
  </>
);
