/**
 * sellxbd.com/start — Facebook বিজ্ঞাপনের ল্যান্ডিং পেজ (ফেসবুক সেলার/ওয়েবসাইট মালিক/বড় হচ্ছে এমন ব্যবসা)।
 * একটাই কাজ: দোকান খোলা (অথবা WhatsApp-এ কথা)। মেনু নেই। প্রতিটা দাবি সিস্টেমে সত্যিই আছে —
 * নতুন কিছু লিখলে আগে কোডে মিলিয়ে নিন। দাম/সেটআপ ফি সুপার অ্যাডমিনের সেটিং থেকে।
 */
import type { Child } from "hono/jsx";
import { cyclePrice, type PlanKey } from "./plans";
import { bn, enNum, taka } from "../shop/lib/format";
import { Icon, type IconName } from "../shop/views/icons";
import type { Fees } from "./pages";

const PLAN_ORDER: PlanKey[] = ["small", "grow", "big"];
const waLink = (phone: string, text: string) => `https://wa.me/${phone.replace(/^0/, "880")}?text=${encodeURIComponent(text)}`;

/** সমস্যা → সমাধান (মোঃ-এর তালিকা, সিস্টেমে যা আছে তা দিয়ে) */
const PAINS = (f: Fees): { ic: IconName; pain: string; fix: string; tag: string }[] => [
  { ic: "wallet", pain: "ওয়েবসাইট বানাতে ডেভেলপার হাজার হাজার টাকা চায়, তার ওপর প্রতি বছর হোস্টিং আর ডোমেইনের খরচ।", fix: `প্যাকেজ মাসে ${taka(f.plans.small.price)} থেকে — হোস্টিং, SSL, আপডেট সব সাথে। বছরে নিলে ১৫% ছাড়, আর দোকান সাজিয়ে দেওয়া ফ্রি।`, tag: "কম খরচে শুরু" },
  { ic: "sliders-horizontal", pain: "ছোট একটা বদলের জন্যও ডেভেলপারের পেছনে ঘুরতে হয়।", fix: "কোড ছাড়া নিজেই সব বদলান — থিম এডিটরে রং-লেখা-ছবি, ল্যান্ডিং পেজ বিল্ডারে নতুন পেজ, মোবাইল থেকেই।", tag: "ডেভেলপার লাগে না" },
  { ic: "clock", pain: "ওয়েবসাইট বানাতে সপ্তাহের পর সপ্তাহ লাগে, ততদিন বিক্রি বন্ধ।", fix: "২ মিনিটে রেডি দোকান — থিম, নমুনা পণ্য, পেজ সব বসানো। শুধু নিজের পণ্য আর ছবি দিন।", tag: "২ মিনিটে দোকান" },
  { ic: "shield-check", pain: "ভুয়া অর্ডারে পার্সেল ফেরত আসে, ডেলিভারি চার্জ আর প্যাকেজিং গচ্চা যায়।", fix: "পাঠানোর আগেই ক্রেতার কুরিয়ার রেকর্ড দেখুন। একই ফোন/নেট থেকে বারবার অর্ডার স্প্যাম ফিল্টার নিজে আলাদা করে।", tag: "ফেক অর্ডার আটকায়" },
  { ic: "rotate-ccw", pain: "রিটার্ন পার্সেল এত বেশি যে লাভ থাকে না।", fix: "কে আগে কয়টা নিয়েছে, কয়টা ফেরত দিয়েছে — শতাংশসহ চোখের সামনে। ঝুঁকির ক্রেতার কাছে bKash/Nagad-এ অগ্রিম চান।", tag: "ফেরত কমে" },
  { ic: "history", pain: "কোন ক্রেতা আগে কী নিয়েছে, ঝামেলা করেছিল কিনা — মনে থাকে না।", fix: "নম্বরে চাপলেই আগের সব অর্ডার, ডেলিভারি আর ফেরতের হিসাব, আর দোকানের নিজের নোট।", tag: "ক্রেতার পুরো ইতিহাস" },
  { ic: "shopping-cart", pain: "ইনবক্স, খাতা আর এক্সেলে অর্ডার — কোনটা কল করা হলো, কোনটা বাকি, গুলিয়ে যায়।", fix: "সব অর্ডার এক তালিকায়, নতুন অর্ডারে শব্দ আর ফোনে নোটিফিকেশন। ফলো-আপের সময় মনে করায়, অর্ডার এডিট এক জায়গায়।", tag: "সহজ অর্ডার সামলানো" },
  { ic: "truck", pain: "প্রতিটা অর্ডারের ঠিকানা কুরিয়ার প্যানেলে কপি-পেস্ট, ইনভয়েস হাতে লেখা।", fix: "Steadfast, Pathao, RedX — টিক দিয়ে এক ক্লিকে বুকিং। ইনভয়েস আর স্টিকার একসাথে প্রিন্ট।", tag: "ঘণ্টার কাজ মিনিটে" },
  { ic: "chart-column", pain: "মাস শেষে বুঝি না আসলে লাভ হলো কত — স্টকও মেলে না।", fix: "কনফার্মে স্টক নিজে কমে, বাতিলে ফেরে। খরচ, কুরিয়ার আর অ্যাডের টাকা বাদ দিয়ে আসল লাভ দেখায়।", tag: "ব্যবসার হিসাব নিজে" },
  { ic: "trending-up", pain: "অ্যাডের খরচ বাড়ছে, কিন্তু Facebook ভুল লোকের কাছে অ্যাড দেখায়।", fix: "Pixel + Conversions API সাথেই। Purchase যায় শুধু কনফার্ম অর্ডারে — ফেক অর্ডারে Facebook ভুল শেখে না।", tag: "অ্যাডের ডেটা ঠিক" },
  { ic: "users", pain: "অর্ডার বাড়লে একা সামলানো যায় না, আবার স্টাফকে সব দেখাতেও ভয়।", fix: "স্টাফের আলাদা রোল (ম্যানেজার, অর্ডার স্টাফ), কে কী বদলেছে তার ইতিহাস, বড় প্যাকেজে বেশি অর্ডার আর স্টাফ।", tag: "বড় হলেও সহজ" },
  { ic: "life-buoy", pain: "ওয়েবসাইট চালানো কঠিন মনে হয় — কিছু ভুল হলে কে দেখবে?", fix: "পুরো প্যানেল বাংলায়, ফেসবুকে পোস্ট দিতে পারলেই চালাতে পারবেন। সমস্যা হলে প্যানেল থেকেই লাইভ চ্যাট, বা WhatsApp/ফোন।", tag: "পাশে আছি" },
];

const GROUPS: { ic: IconName; who: string; pain: string; fix: string[] }[] = [
  { ic: "smartphone", who: "ফেসবুক পেজে বিক্রি করেন, ওয়েবসাইট নেই", pain: "ইনবক্সে \"দাম কত?\" উত্তর দিতে দিতে দিন শেষ, অ্যাডের খরচে লাভ থাকে না।", fix: ["পণ্যের লিংকেই দাম, ছবি, রিভিউ আর অর্ডার ফর্ম", "অ্যাডের জন্য আলাদা ল্যান্ডিং পেজ", "Pixel + CAPI — অ্যাড আসল ক্রেতা খোঁজে"] },
  { ic: "globe", who: "ওয়েবসাইট আছে, কিন্তু চালাতে ঝামেলা", pain: "হোস্টিং, প্লাগইন, সাইট ধীর বা হ্যাক — প্রতিটা বদলে ডেভেলপারের খরচ।", fix: ["হোস্টিং, নিরাপত্তা, আপডেট — আমাদের দায়িত্ব", "নিজের ডোমেইন যুক্ত করুন, বা আমাদের থেকেই কিনুন", "কুরিয়ার, ফেক অর্ডার, হিসাব সব বিল্ট-ইন"] },
  { ic: "rocket", who: "ব্যবসা বড় হচ্ছে, অর্ডার অনেক", pain: "দিনে অনেক অর্ডার, ফেরত পার্সেল আর হাতের কাজে সময় চলে যায়।", fix: ["একসাথে অনেক অর্ডার কনফার্ম আর কুরিয়ারে", "স্প্যাম ফিল্টার আর কুরিয়ার রিপোর্ট নিজে চলে", "স্টাফ, রোল আর প্রতিটা পরিবর্তনের হিসাব"] },
];

/** ক্রেতাদের আসল প্রশ্ন — ভাগে ভাগে */
const FAQ = (f: Fees): { title: string; items: [string, string][] }[] => [
  { title: "শুরু করা", items: [
    ["কম্পিউটার বা কোডিং জানতে হবে?", "না। ফেসবুকে পোস্ট দিতে পারলেই চালাতে পারবেন। পুরো প্যানেল বাংলায়, আর মোবাইল থেকেই সব করা যায় — পণ্য তোলা, অর্ডার, কুরিয়ার।"],
    ["দোকান খুলতে কত সময় লাগে?", "দোকানের নাম, মোবাইল আর ইমেইল দিলে ২ মিনিটে রেডি দোকান — থিম আর নমুনা পণ্য বসানো থাকে। তারপর নিজের পণ্য, ছবি আর দাম বসিয়ে দিন।"],
    ["আমার পণ্য আর দোকান কে সাজিয়ে দেবে?", `বছরের প্যাকেজ নিলে আমরা ৫টা পণ্য, লোগো, ব্যানার আর একটা ল্যান্ডিং পেজ বানিয়ে দিই — ফ্রি। মাসিক প্যাকেজে নিজে সাজাবেন (খুব সহজ), অথবা একবারের সেটআপ ফি ${taka(f.setup)} দিলে আমরা করে দেব।`],
    ["ফ্রি ট্রায়াল আছে?", "ফ্রি প্ল্যান বা ট্রায়াল নেই। তবে দোকান খুলে প্যানেল পুরোটা ঘুরে দেখতে আর সাজাতে পারবেন, আর আমাদের রেডি দোকানগুলো দেখে নিতে পারেন। প্যাকেজ চালু করলেই দোকানে অর্ডার নেওয়া শুরু হয়।"],
    ["ডোমেইন আর হোস্টিং কিনতে হবে?", "হোস্টিং লাগবে না — প্যাকেজের মধ্যেই। শুরুতে ফ্রি ঠিকানা পাবেন (yourshop.sellxbd.com)। নিজের ডোমেইন (yourshop.com) চাইলে যুক্ত করতে পারবেন, বা প্যানেল থেকেই কিনতে পারবেন — ডোমেইনের দাম আলাদা।"],
    ["আমার ফেসবুক পেজ বা পুরনো ওয়েবসাইটের কী হবে?", "ফেসবুক পেজ যেমন আছে থাকবে — পোস্ট আর অ্যাডে দোকানের লিংক দেবেন। আগের ওয়েবসাইটের ডোমেইন থাকলে সেটা এখানে যুক্ত করা যায়।"],
  ] },
  { title: "খরচ আর টাকা", items: [
    ["মাসে খরচ কত?", `${PLAN_ORDER.map((k) => `${f.plans[k].name} ${taka(f.plans[k].price)} (মাসে ${bn(f.plans[k].orders)}টা কনফার্ম অর্ডার)`).join(", ")}। বছরে নিলে ১৫% ছাড়। সব প্যাকেজে সব ফিচার — পার্থক্য শুধু অর্ডারের সংখ্যা, স্টাফ আর ছবির জায়গায়।`],
    ["প্রতি অর্ডারে কমিশন কাটেন?", "না। বিক্রির টাকার কোনো ভাগ নিই না। শুধু প্যাকেজের টাকা।"],
    ["প্যাকেজের চেয়ে বেশি অর্ডার হলে?", `অর্ডার বন্ধ হয় না। সীমার বেশি প্রতি কনফার্ম অর্ডারে ৳${bn(f.plans.small.extra)}/${bn(f.plans.grow.extra)}/${bn(f.plans.big.extra)} (প্যাকেজ অনুযায়ী), মাস শেষে একবারে। সীমার কাছে গেলে আগেই জানানো হয়।`],
    ["ফেক বা বাতিল অর্ডারও কি গোনা হয়?", "না। শুধু যে অর্ডার আপনি কনফার্ম করেন, সেটাই গোনা হয়।"],
    ["টাকা কীভাবে দেব?", "bKash, Nagad বা ব্যাংকে রিচার্জ করে। প্যাকেজের টাকা বিলের দিন ব্যালেন্স থেকে কাটে, প্রতিটা হিসাব প্যানেলে দেখা যায়।"],
    ["চুক্তি আছে? মাঝপথে ছেড়ে দিলে?", "কোনো চুক্তি নেই — যে মাসে চান সে মাসে প্যাকেজ নিন। চাইলে বড় বা ছোট প্যাকেজে বদলাতেও পারবেন।"],
  ] },
  { title: "ফিচার", items: [
    ["ফেক অর্ডার কীভাবে আটকায়?", "চারভাবে: (১) ক্রেতার কুরিয়ার রেকর্ড — আগে কয়টা নিয়েছে, কয়টা ফেরত; (২) স্প্যাম ফিল্টার — একই ফোন বা নেট থেকে বারবার অর্ডার আলাদা তালিকায় যায়; (৩) SellxBD-এর সব দোকানের মিলিত ফেক রেকর্ড আর আপনার ব্লক তালিকা; (৪) ঝুঁকির অর্ডারে অগ্রিম পেমেন্ট চাওয়া।"],
    ["কোন কোন কুরিয়ার আছে?", "Steadfast, Pathao আর RedX — নিজের কুরিয়ার অ্যাকাউন্ট যুক্ত করে টিক দিয়ে এক ক্লিকে পার্সেল বুকিং। কুরিয়ারের আইডি অর্ডারেই দেখা যায়।"],
    ["Facebook Pixel বসাতে পারব?", "হ্যাঁ — Pixel আইডি বসালেই চালু, সাথে Conversions API (সার্ভার থেকে)। Purchase যায় শুধু কনফার্ম অর্ডারে, তাই Facebook আসল ক্রেতা চিনতে শেখে। Google Analytics আর TikTok Pixel-ও আছে।"],
    ["bKash/Nagad-এ টাকা নেওয়া যায়?", "হ্যাঁ — ক্যাশ অন ডেলিভারির পাশাপাশি bKash, Nagad বা Rocket-এ অগ্রিম নেওয়া যায় (পুরো বা শুধু ডেলিভারি চার্জ)। চাইলে শুধু ঝুঁকির অর্ডারে অগ্রিম চাইতে পারেন।"],
    ["অ্যাডের জন্য ল্যান্ডিং পেজ বানানো যায়?", "হ্যাঁ — ল্যান্ডিং পেজ বিল্ডার আর রেডি টেমপ্লেট আছে, চাইলে AI দিয়ে লেখাও বানিয়ে নিতে পারেন। পেজের ভেতরেই অর্ডার ফর্ম, সাইজ/রং বাছাই।"],
    ["কয়টা পণ্য রাখা যায়?", "যত খুশি পণ্য, ক্যাটাগরি আর ল্যান্ডিং পেজ। শুধু ছবির জায়গা প্যাকেজ অনুযায়ী।"],
    ["মোবাইলে অ্যাপ আছে?", "প্যানেল ফোনে অ্যাপের মতো বসিয়ে নেওয়া যায় — নতুন অর্ডারের নোটিফিকেশনও আসে। অর্ডার, কল, কুরিয়ার সব ফোন থেকেই।"],
  ] },
  { title: "নিরাপত্তা আর সাপোর্ট", items: [
    ["আমার দোকানের তথ্য কি নিরাপদ?", "প্রতিটা দোকানের তথ্য আলাদা ডাটাবেসে, Cloudflare-এ চলে। আপনার দোকানের সব তথ্য যখন খুশি ব্যাকআপ হিসেবে ডাউনলোড করতে পারবেন।"],
    ["সমস্যা হলে কে দেখবে?", `প্যানেল থেকেই লাইভ চ্যাট আর টিকেট — বাংলায়।${f.support ? ` জরুরি হলে ${enNum(f.support)} নম্বরে কল বা WhatsApp।` : ""}`],
    ["ছেড়ে দিলে আমার পণ্য আর অর্ডারের তথ্য?", "আপনার তথ্য আপনার — যেকোনো সময় পুরো ব্যাকআপ ডাউনলোড করে রাখতে পারবেন।"],
  ] },
];

const Tick = () => <Icon name="check" size="sm" />;

export const StartPage = ({ f }: { f: Fees }) => {
  const P = f.plans;
  const wa = f.support ? waLink(f.support, "আসসালামু আলাইকুম, SellxBD-তে দোকান খোলার ব্যাপারে জানতে চাই।") : null;
  const faq = FAQ(f);
  const Cta = (p: { big?: boolean; label?: string }) => (
    <div class={`st-cta${p.big ? " st-cta-big" : ""}`}>
      <a href="/signup" class="st-btn st-btn-main">{p.label ?? "দোকান খুলুন — ২ মিনিটে"} <Icon name="arrow-right" size="sm" /></a>
      {wa && <a href={wa} target="_blank" rel="noopener" class="st-btn st-btn-wa"><Icon name="message-circle" size="sm" /> WhatsApp-এ কথা বলুন</a>}
    </div>
  );
  const Sec = (p: { id?: string; soft?: boolean; kicker?: string; title: string; sub?: string; children?: Child; px?: boolean }) => (
    <section class={`st-sec${p.soft ? " st-soft" : ""}`} id={p.id} data-px-pricing={p.px ? "" : undefined}>
      <div class="st-wrap">
        {p.kicker && <p class="st-kicker">{p.kicker}</p>}
        <h2 class="st-h2">{p.title}</h2>
        {p.sub && <p class="st-sub">{p.sub}</p>}
        {p.children}
      </div>
    </section>
  );
  return (
    <div class="st">
      {/* ===== হিরো ===== */}
      <section class="st-hero">
        <div class="st-wrap st-hero-in">
          <div>
            <p class="st-eyebrow"><Icon name="sparkles" size="sm" /> ফেসবুক সেলারদের জন্য তৈরি</p>
            <h1>ফেক অর্ডার আর ঝামেলা ছাড়া — <span>নিজের ই-কমার্স ওয়েবসাইট, ২ মিনিটে</span></h1>
            <p class="st-lead">কোড লাগবে না, ডেভেলপার লাগবে না। দোকান, ল্যান্ডিং পেজ, অর্ডার, কুরিয়ার, ফেক অর্ডার আটকানো আর লাভের হিসাব — সব এক প্যানেলে, মোবাইল থেকেই।</p>
            <Cta />
            <ul class="st-chips">
              <li><Tick /> মাসে {taka(P.small.price)} থেকে</li>
              <li><Tick /> বছরে নিলে সেটআপ ফ্রি</li>
              <li><Tick /> অর্ডারে কোনো কমিশন নেই</li>
              <li><Tick /> বাংলায় সাপোর্ট</li>
            </ul>
          </div>
          <div class="st-mock" aria-hidden="true">
            <div class="st-mock-card">
              <div class="st-mock-top"><b>ORD-1042</b><span class="st-pill st-pill-new">নতুন</span><span class="st-mock-amt">৳১,৫০০</span></div>
              <div class="st-mock-row"><span class="st-mock-img" /><span><b>বেবি দোলনা</b><small>রাশেদা · মিরপুর, ঢাকা</small></span></div>
              <div class="st-mock-cr"><span class="st-mock-pct">৮৭%</span><span><b>ভালো ক্রেতা</b><small>৩০টার মধ্যে ২৬টা ডেলিভারি</small><i><em style="width:87%" /></i></span></div>
              <div class="st-mock-btns"><span class="ok">✓ কনফার্ম</span><span>Steadfast-এ পাঠান</span></div>
            </div>
            <div class="st-mock-card st-mock-spam">
              <div class="st-mock-top"><b>ORD-1043</b><span class="st-pill st-pill-spam">স্প্যাম</span></div>
              <small>একই ফোন থেকে ২৪ ঘণ্টায় ৪টা অর্ডার — আলাদা রাখা হয়েছে</small>
            </div>
            <span class="st-float st-float-1"><Icon name="shield-check" size="sm" /> ফেক অর্ডার আটকানো</span>
            <span class="st-float st-float-2"><Icon name="truck" size="sm" /> এক ক্লিকে কুরিয়ার</span>
          </div>
        </div>
      </section>

      {/* ===== সমস্যা → সমাধান ===== */}
      <Sec kicker="আপনার সমস্যা, আমাদের সমাধান" title="এই সমস্যাগুলো কি আপনারও হয়?" sub="অনলাইনে বিক্রি করা বাংলাদেশের উদ্যোক্তারা প্রতিদিন যেসব ঝামেলায় পড়েন — আর SellxBD কীভাবে সেগুলো সমাধান করে।">
        <div class="st-pains">
          {PAINS(f).map((x) => (
            <article class="st-pain">
              <span class="st-pain-tag">{x.tag}</span>
              <p class="st-pain-q"><Icon name="x" size="sm" /> {x.pain}</p>
              <p class="st-pain-a"><span class="st-ic"><Icon name={x.ic} /></span><span>{x.fix}</span></p>
            </article>
          ))}
        </div>
        <Cta />
      </Sec>

      {/* ===== কার জন্য ===== */}
      <Sec soft kicker="কার জন্য" title="আপনি কোন দলে?">
        <div class="st-groups">
          {GROUPS.map((g) => (
            <article class="st-group">
              <span class="st-group-ic"><Icon name={g.ic} /></span>
              <h3>{g.who}</h3>
              <p class="st-group-pain">{g.pain}</p>
              <ul>{g.fix.map((x) => <li><Tick /> {x}</li>)}</ul>
            </article>
          ))}
        </div>
      </Sec>

      {/* ===== ফেক অর্ডার ===== */}
      <Sec kicker="সবচেয়ে বড় সমস্যা" title="ভুয়া অর্ডারে আর টাকা নষ্ট নয়" sub="একটা ফেরত পার্সেলে ডেলিভারি চার্জ, প্যাকেজিং আর সময় — সব গচ্চা। পাঠানোর আগেই জেনে নিন।">
        <div class="st-fake">
          {[
            ["truck", "কুরিয়ার রিপোর্ট", "ক্রেতা আগে কয়টা পার্সেল নিয়েছে, কয়টা ফেরত দিয়েছে — শতাংশ আর রঙে, অর্ডারের পাশেই।"],
            ["shield-check", "স্প্যাম ফিল্টার", "একই ফোন বা নেট থেকে বারবার অর্ডার, ভুয়া নাম-নম্বর — নিজে থেকে আলাদা তালিকায়। আসল ক্রেতার কোনো সমস্যা হয় না।"],
            ["users", "সব দোকানের মিলিত রেকর্ড", "কোনো নম্বর SellxBD-এর অন্য দোকানে ফেক করে থাকলে আপনিও আগে জানবেন। নিজের ব্লক তালিকাও রাখতে পারবেন।"],
            ["wallet", "ঝুঁকিতে অগ্রিম", "সন্দেহ হলে bKash/Nagad-এ ডেলিভারি চার্জ বা পুরো টাকা অগ্রিম চান — তারপর পাঠান।"],
          ].map(([ic, t, d]) => <div class="st-fake-i"><span class="st-ic"><Icon name={ic as IconName} /></span><div><h3>{t}</h3><p>{d}</p></div></div>)}
        </div>
      </Sec>

      {/* ===== ৩ ধাপ ===== */}
      <Sec soft kicker="কীভাবে শুরু" title="৩ ধাপে নিজের অনলাইন দোকান">
        <ol class="st-steps">
          <li><b>দোকান খুলুন</b><span>নাম, মোবাইল আর ইমেইল দিন — ২ মিনিটে রেডি দোকান, থিম আর নমুনা পণ্যসহ।</span></li>
          <li><b>পণ্য আর পেজ সাজান</b><span>নিজের পণ্য, ছবি, দাম আর ল্যান্ডিং পেজ। বছরের প্যাকেজে আমরা সাজিয়ে দিই।</span></li>
          <li><b>বিজ্ঞাপন দিন, অর্ডার নিন</b><span>প্যাকেজ চালু করুন, অ্যাডে লিংক দিন — অর্ডার, কুরিয়ার আর হিসাব সব এক জায়গায়।</span></li>
        </ol>
      </Sec>

      {/* ===== তুলনা ===== */}
      <Sec kicker="তুলনা করে দেখুন" title="অন্য উপায়ের সাথে পার্থক্য">
        <div class="st-cmp-wrap">
          <table class="st-cmp">
            <thead><tr><th></th><th>শুধু ফেসবুক পেজ</th><th>ডেভেলপার দিয়ে সাইট</th><th>অনেক প্ল্যাটফর্ম</th><th class="st-us">SellxBD</th></tr></thead>
            <tbody>
              <tr><th>শুরুর খরচ</th><td>৳০</td><td>হাজার হাজার টাকা</td><td>মাসিক</td><td class="st-us">মাসে {taka(P.small.price)} থেকে</td></tr>
              <tr><th>চালু হতে সময়</th><td>সাথে সাথে</td><td>কয়েক সপ্তাহ</td><td>কয়েক মিনিট</td><td class="st-us">২ মিনিট</td></tr>
              <tr><th>ফেক অর্ডার আটকানো</th><td>✗</td><td>সাধারণত নেই</td><td>প্রায়ই দামি প্ল্যানে</td><td class="st-us">সব প্যাকেজে</td></tr>
              <tr><th>Pixel + Conversions API</th><td>✗</td><td>আলাদা কাজ</td><td>প্রায়ই দামি প্ল্যানে</td><td class="st-us">সব প্যাকেজে</td></tr>
              <tr><th>কুরিয়ার বুকিং</th><td>হাতে হাতে</td><td>আলাদা খরচে</td><td>অনেক জায়গায় CSV ফাইল</td><td class="st-us">সরাসরি এক ক্লিকে</td></tr>
              <tr><th>অর্ডারে কমিশন</th><td>—</td><td>—</td><td>কোথাও কোথাও</td><td class="st-us">নেই</td></tr>
              <tr><th>সেটআপ করে দেওয়া</th><td>—</td><td>টাকা দিয়ে</td><td>সাধারণত না</td><td class="st-us">বছরে নিলে ফ্রি</td></tr>
            </tbody>
          </table>
        </div>
      </Sec>

      {/* ===== দাম ===== */}
      <Sec soft id="price" px kicker="দাম" title="সব প্যাকেজে সব ফিচার — শুধু অর্ডারের সংখ্যায় পার্থক্য" sub="বছরে নিলে ১৫% ছাড় আর দোকান সাজিয়ে দেওয়া (৫টা পণ্য, লোগো, ব্যানার, একটা ল্যান্ডিং পেজ) — ফ্রি।">
        <div class="st-plans">
          {PLAN_ORDER.map((k) => (
            <div class={`st-plan${k === "grow" ? " st-plan-hot" : ""}`}>
              {k === "grow" && <span class="st-plan-badge">সবচেয়ে জনপ্রিয়</span>}
              <h3>{P[k].name}</h3>
              <p class="st-plan-for">{P[k].for}</p>
              <div class="st-plan-price">{taka(cyclePrice(P[k].price, 12))}<small>/বছর</small></div>
              <p class="st-plan-m">মাসে {taka(Math.round(cyclePrice(P[k].price, 12) / 12))} পড়ে · মাসিক নিলে {taka(P[k].price)}</p>
              <span class="st-plan-free"><Icon name="gift" size="sm" /> সেটআপ ফ্রি</span>
              <ul>
                <li><Tick /> মাসে {bn(P[k].orders)}টা কনফার্ম অর্ডার</li>
                <li><Tick /> {P[k].staff ? `${bn(P[k].staff)} জন স্টাফ` : "শুধু মালিক"}</li>
                <li><Tick /> সব ফিচার</li>
              </ul>
              <a href="/signup" class={`st-btn ${k === "grow" ? "st-btn-main" : "st-btn-line"}`}>শুরু করুন</a>
            </div>
          ))}
        </div>
        <p class="st-note">মাসিক প্যাকেজে দোকান নিজে সাজাবেন, অথবা একবারের সেটআপ ফি {taka(f.setup)}। <a href="/pricing#compare">সব ফিচারের পুরো তুলনা দেখুন →</a></p>
      </Sec>

      {/* ===== প্রশ্নোত্তর ===== */}
      <Sec kicker="প্রশ্ন আছে?" title="ওয়েবসাইট বানানোর আগে সবাই যা জানতে চান">
        <div class="st-faq">
          {faq.map((g) => (
            <div class="st-faq-g">
              <h3>{g.title}</h3>
              {g.items.map(([q, a], i) => <details open={g === faq[0] && i === 0}><summary>{q}<Icon name="chevron-down" size="sm" class="st-chev" /></summary><p>{a}</p></details>)}
            </div>
          ))}
        </div>
      </Sec>

      {/* ===== শেষ ডাক ===== */}
      <section class="st-final">
        <div class="st-wrap">
          <h2>আজই নিজের অনলাইন দোকান খুলুন</h2>
          <p>২ মিনিটে রেডি দোকান। বছরে নিলে ১৫% ছাড় আর সেটআপ ফ্রি। প্রশ্ন থাকলে সরাসরি কথা বলুন।</p>
          <Cta big />
          {f.support && <p class="st-final-call"><Icon name="phone" size="sm" /> <a href={`tel:${f.support}`}>{enNum(f.support)}</a></p>}
        </div>
      </section>

      <div class="st-sticky">
        <a href="/signup" class="st-btn st-btn-main">দোকান খুলুন <Icon name="arrow-right" size="sm" /></a>
        {wa && <a href={wa} target="_blank" rel="noopener" class="st-btn st-btn-wa" aria-label="WhatsApp"><Icon name="message-circle" size="sm" /></a>}
      </div>
    </div>
  );
};

/** মেনু ছাড়া হেডার — শুধু কল আর দোকান খোলা */
export const StartNav = ({ support }: { support: string }) => (
  <div class="st-nav">
    {support && <a href={`tel:${support}`} class="st-nav-call"><Icon name="phone" size="sm" /><span>{enNum(support)}</span></a>}
    <a href="/signup" class="st-nav-cta">দোকান খুলুন</a>
  </div>
);
