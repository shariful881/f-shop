/**
 * গুড্ডি — এক পণ্যের সাইট (রজনী ফ্যাশন)।
 * ক্রম: অফারের ছবি আর দাম → চার রঙের ঘোরানো ভিডিও → কাছ থেকে দেখুন → কেন এখান থেকে → সাইজ → অর্ডার ফর্ম → কীভাবে পাবেন → রিভিউ (আসল) → প্রশ্নোত্তর।
 * দাম, ছবি, সাইজ, রং, ডেলিভারি চার্জ আর বিবরণ সব অ্যাডমিন থেকে আসে। লেখাগুলো নিচের T-তে।
 * মোঃ-এর নিয়ম: "গরমে আরাম" দাবি নয়, বানানো রিভিউ বা নকল কাউন্টডাউন নয়, মোবাইলে পাশে সোয়াইপ নয়।
 */
import { raw } from "hono/html";
import { bn, discountPercent, imageUrl, taka } from "../../lib/format";
import { parseGallery } from "../../lib/products";
import { deliveryCharge } from "../../lib/settings";
import { sanitizeHtml } from "../../lib/sanitize";
import { MadeBy, waHref } from "../../views/pro";
import { ASSET_VERSION } from "../../views/layout";
import { customMetaOf } from "../meta";
import { fillThanks, LandingPage, OrderForm } from "../../views/shop";
import { AREA_LABEL } from "../../lib/orders";
import type { Settings } from "../../lib/settings";
import type { CustomThemeViews, FooterProps, HeaderProps, LandingProps, ThanksProps } from "../types";

const T = {
  bar: "সারা বাংলাদেশে ক্যাশ অন ডেলিভারি",
  verified: "১০০% ইন্ডিয়ান গুড্ডি",
  lead: "এক কম্বোতেই ৪টি সুন্দর কালার",
  colorsTitle: "এই চারটা রংই পাবেন",
  colorsSub: "প্রতিটা রঙের একটা করে, চারপাশ ঘুরিয়ে দেখুন",
  /** [ফাইলের নাম, রং] — ভিডিও আর ছবি public/custom-themes/guddi/img/ */
  colors: [["black", "কালো"], ["red", "লাল"], ["maroon", "মেরুন"], ["golden", "গোল্ডেন"]] as [string, string][],
  points: [["cash", "হাতে পেয়ে টাকা"], ["swap", "সাইজ বদলানো যায়"], ["lock", "গোপন প্যাকেট"]] as [string, string][],
  whyTitle: "দোকানে গিয়ে সাইজ বলতে অস্বস্তি লাগে?",
  whySub: "এখানে ঘরে বসে নিজের মতো করে বাছুন।",
  why: [
    ["india", "ইন্ডিয়ান গুড্ডি", "আমরা নিজেরা সরাসরি ভারত থেকে আনি।"],
    ["size", "সাইজ মিলিয়ে তবে পাঠাই", "পাঠানোর আগে কল করে আপনার সাইজ আরেকবার জেনে নিই।"],
    ["swap", "না মিললে বদল", "সাইজ ঠিক না হলে কল করুন, বদলের ব্যবস্থা করে দেব।"],
    ["lock", "গোপন থাকে", "প্যাকেটের গায়ে পণ্যের নাম বা ছবি থাকে না।"],
  ] as [string, string, string][],
  closeTitle: "কাছ থেকে দেখুন",
  closeSub: "সেলাই, ফিতা আর হুক কেমন, দেখে নিন",
  /** শুধু ছবিতে যা দেখা যায় */
  close: [
    ["d-strap", "ফিতা ছোট-বড় করা যায়"],
    ["d-hook", "পেছনে দুই সারি হুক"],
    ["d-cup", "পুরো ঢাকা কাপ"],
    ["d-band", "নিচে চওড়া ব্যান্ড"],
  ] as [string, string][],
  sizeTitle: "সাইজ বুঝবেন যেভাবে",
  size: [
    ["এখন যেটা পরেন, সেই সাইজটাই নিন", "যেমন এখন ৩৬ পরলে এখানেও ৩৬ বাছুন।"],
    ["সাইজ মনে নেই?", "পুরনো ব্রার পেছনের লেবেলে সংখ্যাটা লেখা থাকে।"],
    ["লেবেল মুছে গেছে?", "কাছাকাছি একটা সাইজ বেছে নোটে \"সাইজ জানি না\" লিখুন। আমরা কল করে ঠিক করে নেব।"],
  ] as [string, string][],
  orderTitle: "অর্ডার করুন",
  orderSub: "আগে কোনো টাকা দিতে হবে না",
  stepsTitle: "অর্ডারের পর যা হবে",
  steps: [
    ["আমরা কল করব", "সাইজ আর ঠিকানা মিলিয়ে নিতে।"],
    ["প্যাকেট পাঠাব", "সাধারণ প্যাকেটে, কুরিয়ারে।"],
    ["হাতে পেয়ে টাকা দেবেন", "ডেলিভারিম্যানের কাছে।"],
  ] as [string, string][],
  faqTitle: "যা জানতে চান",
  faqs: [
    ["আগে কি টাকা দিতে হবে?", "না। পণ্য হাতে পেয়ে ডেলিভারিম্যানকে টাকা দেবেন।"],
    ["কোন কোন রং পাব?", "কালো, লাল, মেরুন আর গোল্ডেন। প্রতিটা একটা করে, মোট ৪টা।"],
    ["৪টা কি আলাদা সাইজের নেওয়া যায়?", "একটা কম্বোর ৪টাই এক সাইজের। আলাদা সাইজ লাগলে নোটে লিখে দিন, কল করে জানাব দেওয়া যাবে কিনা।"],
    ["সাইজ না মিললে কী করব?", "আমাদের কল করুন। সাইজ বদলের ব্যবস্থা করে দেব।"],
    ["প্যাকেট দেখে কি কেউ বুঝবে?", "না। সাধারণ প্যাকেটে পাঠানো হয়, গায়ে পণ্যের নাম বা ছবি থাকে না।"],
  ] as [string, string][],
  callHours: "সকাল ১০টা থেকে রাত ৮টার",
};

/** কম্বোতে কয় পিস — নাম থেকে ("৪ পিস") */
const PIECES = /([\d০-৯]+)\s*(?:পিস|pcs?|piece)/i;
export const pieces = (name: string) => {
  const m = PIECES.exec(name)?.[1];
  return m ? parseInt(m.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))), 10) : 0;
};
/** থিমের নিজের ছবি-ভিডিও */
export const own = (f: string) => `/custom-themes/guddi/img/${f}?v=${ASSET_VERSION}`;
/** ছোট ঘরের (৭২-১২০px) জন্য থিমের ছবির হালকা রূপ `<নাম>-s.webp`; অ্যাডমিনের ছবি যেমন আছে */
const small = (u: string) => (u.startsWith("/custom-themes/guddi/img/") ? u.replace(".webp", "-s.webp") : u);
/** অ্যাডমিনে ছবি না থাকলে অফারের ছবিটা */
export const pic = (k?: string | null) => (k ? imageUrl(k) : own("combo.webp"));
export const tel = (s: Settings) => (s.contact_phone || "").replace(/[^\d+]/g, "");

const ICON: Record<string, string> = {
  india: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/>',
  size: '<rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/>',
  swap: '<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5"/>',
  lock: '<rect x="4.5" y="11" width="15" height="9.5" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.500v5M18 9.500v5"/>',
  turn: '<path d="M20.500 12a8.500 8.500 0 1 1-2.600-6.100"/><path d="M20.500 3v4.500H16"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};
const TICK = raw('<svg class="gd-tick" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="m12 1.5 2.7 2 3.3-.2 1 3.2 2.8 1.8L20.700 11.500 21.800 14.700 19 16.500l-1 3.200-3.300-.2-2.700 2-2.700-2-3.300.2-1-3.200-2.800-1.800 1.100-3.200-1.100-3.200L5 6.500l1-3.200 3.300.2z"/><path d="m8 11.800 2.800 2.800 5.200-5.400" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>');
export const Ico = ({ n }: { n: string }) => raw(`<svg class="gd-ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] ?? ""}</svg>`);

/* ---------- রং ---------- */
const COLORS: [RegExp, string][] = [
  [/কালো|black/i, "#1c1a1b"], [/সাদা|white/i, "#ffffff"], [/মেরুন|maroon/i, "#7b1e2b"], [/গোলাপি|পিংক|pink/i, "#e58ba6"], [/স্কিন|নুড|বেইজ|skin|nude/i, "#dcae8c"],
  [/লাল|red/i, "#c62828"], [/নেভি|navy/i, "#1f2a56"], [/আকাশি|sky/i, "#7fb8dc"], [/নীল|blue/i, "#1e5bb8"], [/সবুজ|green/i, "#2e7d32"], [/বেগুনি|purple/i, "#7b3fa0"],
  [/গোল্ডেন|সোনালি|golden/i, "#d9a878"], [/পিচ|peach/i, "#f2b79a"], [/ধূসর|ছাই|gr[ae]y|ash/i, "#9e9e9e"], [/কফি|বাদামি|coffee|brown/i, "#6d4433"],
];
const swatch = (n: string) => COLORS.find(([r]) => r.test(n))?.[1];
/** "কালো, স্কিন, মেরুন" → চেনা রংগুলো; একটাও না চিনলে খালি */
const dots = (label: string) => label.split(/[,+\-–·]/).map((x) => swatch(x.trim())).filter((x): x is string => !!x);
const Dots = ({ of }: { of: string }) => <>{dots(of).map((x) => <i style={`background:${x}`}></i>)}</>;

/** ভ্যারিয়েন্ট "36" বা "36 / কালো, স্কিন, মেরুন, গোলাপি" → সাইজ আর রঙের সারি */
const isSize = (x: string) => /^([\d০-৯]{2}[A-Da-d]{0,2}|X{0,3}S|M|X{0,4}L)$/i.test(x);
function split(labels: string[]) {
  const parts = labels.map((l) => l.split(" / ").map((x) => x.trim()));
  if (!parts.length || parts.some((p) => !isSize(p[0]!) || p.length > 2 || p.length !== parts[0]!.length)) return null;
  const uniq = (i: number) => [...new Set(parts.map((p) => p[i]).filter((x): x is string => !!x))];
  return { sizes: uniq(0), sets: uniq(1) };
}

/* ---------- হেডার আর ফুটার ---------- */
const Header = ({ s }: HeaderProps) => (
  <>
    <div class="gd-bar">{T.bar}</div>
    <header class="gd-head">
      <div class="gd-wrap">
        <a href="/" class="gd-logo">{!s.logo && customMetaOf(s)?.logo ? <img class="gd-lockup" src={`${customMetaOf(s)!.logo}?v=${ASSET_VERSION}`} alt={s.site_name || ""} width="163" height="42" /> : <>{s.logo ? <img src={imageUrl(s.logo)} alt="" height="38" /> : null}<span>{s.site_name || "দোকান"}</span></>}</a>
        {tel(s) && <a href={`tel:${tel(s)}`} class="gd-call"><Ico n="phone" /><span>{s.contact_phone}</span></a>}
      </div>
    </header>
  </>
);

const Footer = ({ s, pages = [] }: FooterProps) => {
  const wa = waHref(s);
  return (
    <footer class="gd-foot">
      <div class="gd-wrap">
        <b>{s.site_name || "দোকান"}</b>
        <div class="gd-foot-c">
          {tel(s) && <a href={`tel:${tel(s)}`}>{s.contact_phone}</a>}
          {wa && <a href={wa} target="_blank" rel="noopener">WhatsApp</a>}
          {s.facebook_page && <a href={s.facebook_page} target="_blank" rel="noopener">ফেসবুক পেজ</a>}
        </div>
        <nav aria-label="ফুটার লিংক">
          <a href="/track">অর্ডার ট্র্যাক করুন</a>
          {pages.map((x) => <a href={x.href ?? `/page/${x.slug}`}>{x.title}</a>)}
        </nav>
        <small>© {bn(new Date().getFullYear())} {s.site_name || "দোকান"}</small>
        <MadeBy />
      </div>
    </footer>
  );
};

/* ---------- ব্রাউজারের কোড: ছবি বদল, সাইজ-রং বাছাই, নিচের বাটন ---------- */
const JS = `(function(){
var main=document.querySelector("[data-gd-main]");
document.querySelectorAll("[data-gd-thumb]").forEach(function(b,i,all){b.addEventListener("click",function(){main.removeAttribute("srcset");main.src=b.dataset.gdThumb;all.forEach(function(x){x.setAttribute("aria-pressed",x===b?"true":"false")})})});
// ভিডিও: কাছে এলে নামে, চোখের সামনে থাকলে ঘোরে। iPhone-এ Range ছাড়া সরাসরি mp4 চলে না, তাই blob করে বসানো। চাপলে থামে/চলে।
var vs=[].slice.call(document.querySelectorAll("[data-gd-video]")),calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
function run(v){v.muted=true;var p=v.play();if(p&&p.catch)p.catch(function(){})}
function load(v){if(v._l)return v._l;return v._l=fetch(v.dataset.gdVideo).then(function(r){if(!r.ok)throw 0;return r.blob()}).then(function(b){v.src=URL.createObjectURL(new Blob([b],{type:"video/mp4"}))}).catch(function(){v._l=null})}
vs.forEach(function(v){v.addEventListener("click",function(){if(v.paused){v._stop=false;load(v).then(function(){run(v)})}else{v._stop=true;v.pause()}})});
// পোস্টার কাছে এলে নামে, যাতে প্রথম ছবির সাথে নেট নিয়ে টানাটানি না হয়
function ps(v){if(v.dataset.gdPoster){v.poster=v.dataset.gdPoster;v.removeAttribute("data-gd-poster")}}
if(window.IntersectionObserver){var po=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){ps(e.target);po.unobserve(e.target)}})},{rootMargin:"500px 0px"});addEventListener("load",function(){vs.forEach(function(v){po.observe(v)})})}else vs.forEach(ps);
if(window.IntersectionObserver&&!calm){var vo=new IntersectionObserver(function(es){es.forEach(function(e){var v=e.target;v._in=e.isIntersecting;if(v._in)load(v).then(function(){if(v._in&&!v._stop)run(v)});else v.pause()})},{rootMargin:"120px 0px"});vs.forEach(function(v){vo.observe(v)})}
var bar=document.querySelector(".gd-sticky"),seen=[];
if(bar&&window.IntersectionObserver){var io=new IntersectionObserver(function(es){es.forEach(function(e){seen=seen.filter(function(x){return x!==e.target});if(e.isIntersecting)seen.push(e.target)});bar.classList.toggle("off",seen.length>0)},{rootMargin:"0px 0px -40px 0px"});
document.querySelectorAll("#order,.gd-hero .gd-btn").forEach(function(x){io.observe(x)})}
var f=document.getElementById("order-form"),w=document.querySelector("[data-gd-pick]");if(!f||!w)return;
var box=f.querySelector("[data-vt]");if(!box)return;box.classList.add("gd-hide");w.hidden=false;
var two=w.dataset.two==="1",sel={size:"",set:""},msg=w.querySelector("[data-gd-msg]");
var radios=[].slice.call(f.querySelectorAll("input[name=variant_id]"));
// সাইজের খবর দুই জায়গায়: বাছার ঘরের উপরে, আর অর্ডার বাটনের ঠিক উপরে হিসাবের ঘরে — যাতে না বেছে বা ভুল বেছে কেউ এগিয়ে না যায়
var st=w.querySelector("[data-gd-state]"),sum=f.querySelector(".summary"),rec=document.createElement("div"),rb=document.createElement("button");
rec.className="gd-recap";rec.innerHTML="<span>আপনার ব্রা সাইজ</span>";rb.type="button";rec.appendChild(rb);if(sum)sum.insertBefore(rec,sum.firstChild);
function up(){w.scrollIntoView({behavior:"smooth",block:"center"})}rb.addEventListener("click",up);
function tell(ok){var b=ok&&w.querySelector('[data-k=size][aria-pressed=true]'),x=b?b.textContent:"";w.classList.toggle("done",!!ok);st.textContent=ok?"আপনি "+x+" সাইজ বেছেছেন":"সাইজ এখনো বাছেননি";rec.classList.toggle("ok",!!ok);rb.innerHTML=ok?"<b>"+x+"</b> বদলান":"এখন বাছুন"}
function find(a,b){var l=two?a+" / "+b:a;return radios.filter(function(r){return r.dataset.label===l})[0]}
function draw(){
w.querySelectorAll("[data-k]").forEach(function(b){var on=sel[b.dataset.k]===b.dataset.v;b.setAttribute("aria-pressed",on?"true":"false");
var r=two?(b.dataset.k==="size"?(sel.set&&find(b.dataset.v,sel.set)):(sel.size&&find(sel.size,b.dataset.v))):find(b.dataset.v);
b.classList.toggle("no",!!(two?(b.dataset.k==="size"?sel.set:sel.size):1)&&(!r||r.disabled))});
radios.forEach(function(r){r.checked=false});msg.textContent="";msg.className="gd-msg";w.classList.remove("err");tell(false);
if(!sel.size||(two&&!sel.set))return;
var hit=find(sel.size,sel.set);
if(hit&&!hit.disabled){hit.checked=true;hit.dispatchEvent(new Event("change",{bubbles:true}));tell(true)}
else{msg.textContent=two?"এই সাইজে এই রং এখন নেই। অন্যটা বাছুন।":"এই সাইজ এখন নেই। অন্যটা বাছুন।";msg.className="gd-msg bad"}}
w.addEventListener("click",function(e){var b=e.target.closest("[data-k]");if(!b)return;sel[b.dataset.k]=b.dataset.v;draw()});
var c=radios.filter(function(r){return r.checked})[0];if(c){var p=c.dataset.label.split(" / ");sel.size=p[0];sel.set=p[1]||""}draw();
// ডেলিভারি এলাকা আগে থেকে বাছা থাকে না (ভুল চার্জ ঠেকাতে) — না বাছলে ফর্ম যায় না
var ac=f.querySelector(".area-cards"),am=f.querySelector("[data-area-msg]");
if(ac)ac.addEventListener("change",function(){ac.classList.remove("err");if(am)am.textContent=""});
f.addEventListener("submit",function(e){if(radios.some(function(r){return r.checked})){if(!ac||f.querySelector("input[name=area]:checked"))return;e.preventDefault();e.stopImmediatePropagation();ac.classList.add("err");if(am)am.textContent="ঢাকার ভিতরে না বাইরে, বাছুন।";ac.scrollIntoView({behavior:"smooth",block:"center"});return}e.preventDefault();e.stopImmediatePropagation();
if(!msg.textContent){msg.textContent=!sel.size?"আগে আপনার সাইজটা বাছুন।":"রঙের সেটটা বাছুন।";msg.className="gd-msg bad"}w.classList.remove("err");void w.offsetWidth;w.classList.add("err");up()},true);
})();`;

/* ---------- পণ্যের পেজ (হোম) ---------- */
const Landing = (props: LandingProps) => {
  const { p, variants = [], settings: s, form, closed, cfg, reviews, home } = props;
  // গুড্ডি ছাড়া অন্য পণ্য: মূল ল্যান্ডিং, যাতে গুড্ডির লেখা সেখানে না যায়
  if (!p.slug.includes("guddi")) return <LandingPage {...props} />;
  const gallery = parseGallery(p.gallery_json).filter((k) => k !== p.image);
  const shots = gallery.length ? [p.image, ...gallery].slice(0, 5).map(pic) : [pic(p.image), ...T.colors.map(([k]) => own(`${k}-f.webp`))];
  const off = discountPercent(p.price, p.compare_price);
  const n = pieces(p.name);
  const opt = split(variants.map((v) => v.label));
  const fd = p.free_delivery === 1;
  const charge = (a: "inside" | "outside") => (fd ? "ফ্রি" : taka(deliveryCharge(s, a, undefined, fd)));
  const soldOut = (x: string) => !variants.some((v) => v.active && v.label.split(" / ").some((y) => y.trim() === x));
  const Price = () => (
    <div class="gd-price">
      <b>{taka(p.price)}</b>
      {off > 0 && <del>{taka(p.compare_price!)}</del>}
      {n > 1 && <span>{bn(n)} পিস একসাথে</span>}
    </div>
  );
  /** শুধু হোমে, অর্ডার ফর্মের আগে — ল্যান্ডিং লিংকে (/p/slug) নেই (মোঃ) */
  const tips = (
    <>
      <section class="gd-sec">
        <div class="gd-wrap">
          <h2>{T.whyTitle}</h2>
          <p class="gd-sub">{T.whySub}</p>
          <div class="gd-why">{T.why.map(([i, t, d]) => <div><Ico n={i} /><h3>{t}</h3><p>{d}</p></div>)}</div>
        </div>
      </section>

      <section class="gd-sec gd-tint">
        <div class="gd-wrap gd-narrow">
          <h2>{T.sizeTitle}</h2>
          <dl class="gd-size">{T.size.map(([a, b]) => <div><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        </div>
      </section>
    </>
  );
  return (
    <div class="gd">
      <section class="gd-hero">
        <div class="gd-wrap">
          <div class="gd-shots">
            <img class="gd-main" data-gd-main src={shots[0]} srcset={p.image ? undefined : `${own("combo-720.webp")} 720w, ${own("combo.webp")} 1000w`} sizes={p.image ? undefined : "(min-width: 860px) 540px, 97vw"} alt={p.name} width="800" height="800" fetchpriority="high" />
            {shots.length > 1 && (
              <div class="gd-thumbs">{shots.map((k, i) => <button type="button" data-gd-thumb={k} aria-pressed={i ? "false" : "true"} aria-label={`ছবি ${bn(i + 1)}`}><img src={small(k)} alt="" width="120" height="120" loading="lazy" /></button>)}</div>
            )}
          </div>
          <div class="gd-intro">
            <p class="gd-verified">{TICK}{T.verified}</p>
            <h1>{p.headline || p.name}</h1>
            {/* রঙের কথা দাগ দিয়ে — পণ্যের ছোট বিবরণে একই কথা, তাই এখানে আর লেখা হয় না। সাইজও শুধু অর্ডার ফর্মে (মোঃ) */}
            <p class="gd-lead">{T.lead}</p>
            <ul class="gd-hues">{T.colors.map(([, n]) => <li><i style={`background:${swatch(n)}`}></i>{n}</li>)}</ul>
            <div class="gd-offer">
              <div class="gd-offer-p"><small>৳</small><b>{taka(p.price).replace("৳", "")}</b>{off > 0 && <del>{taka(p.compare_price!)}</del>}</div>
              {n > 1 && <div class="gd-offer-n"><b>{bn(n)} পিস একসাথে</b><span>প্রতিটা প্রায় {taka(Math.round(p.price / n))}</span></div>}
              <a href="#order" class="gd-btn">অর্ডার করুন</a>
            </div>
            <ul class="gd-points">{T.points.map(([i, x]) => <li><Ico n={i} />{x}</li>)}</ul>
          </div>
        </div>
      </section>

      <section class="gd-sec">
        <div class="gd-wrap">
          <h2>{T.colorsTitle}</h2>
          <p class="gd-sub">{T.colorsSub}</p>
          <div class="gd-turn">
            {T.colors.map(([k, n]) => (
              <figure class="gd-card">
                <div class="gd-vid">
                  <video data-gd-video={own(`${k}.mp4`)} data-gd-poster={own(`${k}.webp`)} width="480" height="600" muted loop playsinline preload="none" aria-label={`${n} রঙের ব্রা, চারপাশ ঘুরিয়ে দেখানো`}></video>
                  <span class="gd-360" aria-hidden="true"><Ico n="turn" />৩৬০°</span>
                </div>
                <figcaption><i style={`background:${swatch(n)}`}></i>{n}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section class="gd-sec gd-tint">
        <div class="gd-wrap">
          <h2>{T.closeTitle}</h2>
          <p class="gd-sub">{T.closeSub}</p>
          <div class="gd-close">
            {T.close.map(([f, x]) => (
              <figure class="gd-card">
                <img src={own(`${f}.webp`)} srcset={`${own(`${f}-360.webp`)} 360w, ${own(`${f}.webp`)} 560w`} sizes="(min-width: 860px) 250px, 46vw" alt="" width="560" height="560" loading="lazy" />
                <figcaption>{x}</figcaption>
              </figure>
            ))}
          </div>
          {p.details_html && <div class="gd-details" dangerouslySetInnerHTML={{ __html: sanitizeHtml(p.details_html) }} />}
        </div>
      </section>

      {home && tips}

      <section id="order" class="gd-order">
        <div class="gd-wrap gd-narrow">
          <h2>{T.orderTitle}</h2>
          <p class="gd-sub">{T.orderSub}</p>
          <div class="gd-form">
            <div class="gd-item"><img src={small(pic(p.image))} alt="" width="72" height="72" loading="lazy" /><div><b>{p.name}</b><Price /></div></div>
            {closed ? <div class="alert alert-error">{closed}</div> : (
              <>
                {opt && (
                  <div class="gd-pick" data-gd-pick data-two={opt.sets.length ? "1" : "0"} hidden>
                    <div class="gd-pick-h"><b>আপনার ব্রা সাইজ নির্বাচন করুন</b><span data-gd-state>সাইজ এখনো বাছেননি</span></div>
                    <div class="gd-sizes">{opt.sizes.map((x) => <button type="button" data-k="size" data-v={x} aria-pressed="false" class={soldOut(x) ? "no" : ""}>{bn(x)}</button>)}</div>
                    {opt.sets.length > 0 && (
                      <>
                        <b class="gd-label">রঙের সেট</b>
                        <div class="gd-opts">{opt.sets.map((x) => <button type="button" data-k="set" data-v={x} aria-pressed="false"><span><Dots of={x} /></span>{x}</button>)}</div>
                      </>
                    )}
                    <p class="gd-msg" data-gd-msg aria-live="polite"></p>
                  </div>
                )}
                <OrderForm settings={s} subtotal={p.price} basePrice={p.price} productId={p.id} source="landing" form={form} variants={variants} variantStyle="pills" freeDelivery={fd} areaCards />
              </>
            )}
          </div>
        </div>
      </section>

      {/* ল্যান্ডিং লিংকে অর্ডার ফর্মই শেষ (মোঃ); এগুলো শুধু হোমে */}
      {home && (
        <>
          <section class="gd-sec">
            <div class="gd-wrap gd-narrow">
              <h2>{T.stepsTitle}</h2>
              <ol class="gd-steps">{T.steps.map(([a, b], i) => <li><i>{bn(i + 1)}</i><div><b>{a}</b><span>{b}</span></div></li>)}</ol>
              <div class="gd-ship">
                <div><span>ঢাকার ভিতরে</span><b>{charge("inside")}</b>{s.delivery_time_inside && <small>{s.delivery_time_inside}</small>}</div>
                <div><span>ঢাকার বাইরে</span><b>{charge("outside")}</b>{s.delivery_time_outside && <small>{s.delivery_time_outside}</small>}</div>
              </div>
            </div>
          </section>

          {reviews ? <section class="gd-sec"><div class="gd-wrap gd-narrow">{reviews}</div></section> : null}

          <section class="gd-sec gd-tint">
            <div class="gd-wrap gd-narrow">
              <h2>{T.faqTitle}</h2>
              {T.faqs.map(([q, a]) => <details class="gd-faq"><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </section>
        </>
      )}

      {!closed && <a href="#order" class="gd-sticky"><span>{taka(p.price)}</span>অর্ডার করুন</a>}
      <script dangerouslySetInnerHTML={{ __html: JS }} />
    </div>
  );
};

/* ---------- ধন্যবাদ পেজ ---------- */
/** কল করার সময় (ঢাকা): সকাল ১০টা – রাত ৮টা। "now" = এখন কল চলছে, "today" = আজ ১০টায় শুরু, "tomorrow" = রাত ৮টার পর */
export const callWindow = (ms: number): "now" | "today" | "tomorrow" => {
  const h = new Date(ms + 6 * 3600_000).getUTCHours();
  return h < 10 ? "today" : h < 20 ? "now" : "tomorrow";
};
const WA = raw('<svg class="gd-ic gd-wa-ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="none" d="M12 2a9.900 9.900 0 0 0-8.500 15L2 22l5.200-1.400A9.900 9.900 0 1 0 12 2zm0 18.100a8.200 8.200 0 0 1-4.200-1.200l-.3-.2-3.100.8.8-3-.2-.3A8.200 8.200 0 1 1 12 20.100zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8s-.4-.1-.6.1-.6.800-.8 1-.3.200-.5.100a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.300-.4.700-1.300a.5.5 0 0 0 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300 2.900 2.900 0 0 0-.9 2.200 5.100 5.100 0 0 0 1.100 2.700 11.600 11.600 0 0 0 4.400 3.900c1.600.7 2.300.8 3.100.6a2.600 2.600 0 0 0 1.700-1.200 2.100 2.100 0 0 0 .1-1.200c0-.1-.2-.2-.4-.3z"/></svg>');

const Thanks = ({ order: o, items, settings: s, images = {} }: ThanksProps) => {
  const advance = o.pay_trx ? o.advance_amount ?? 0 : 0;
  const due = Math.max(0, o.total - advance);
  const name = (o.name || "").trim();
  const when = callWindow(Date.now());
  // WhatsApp: অর্ডারের সব তথ্য আগে থেকে লেখা, ক্রেতা শুধু পাঠাবেন
  const wa = waHref(s) && `${waHref(s)}?text=${encodeURIComponent([
    "আসসালামু আলাইকুম, আমি অর্ডারটি কনফার্ম করতে চাই।", "",
    `অর্ডার নম্বর: ${o.order_no}`,
    ...items.map((i) => `পণ্য: ${i.product_name}${i.variant_label ? ` (সাইজ ${i.variant_label})` : ""}${(i.qty || 1) > 1 ? ` × ${bn(i.qty)}` : ""}`),
    `মোট: ${taka(due)} (ডেলিভারি চার্জসহ)`, "",
    `নাম: ${name}`, `মোবাইল: ${o.phone}`, `ঠিকানা: ${o.address}`,
  ].join("\n"))}`;
  return (
    <div class="gd ty">
      <section class="ty-top">
        <span class="ty-arch"><Ico n="check" /></span>
        <h1>ধন্যবাদ{name && name.length <= 24 ? `, ${name}` : ""}!</h1>
        <p>আপনার অর্ডারটি আমরা পেয়েছি</p>
        <span class="ty-no">অর্ডার নম্বর <b>{o.order_no}</b></span>
      </section>
      <div class="gd-wrap gd-narrow">
        <section class="ty-call">
          {when === "now" ? (
            <>
              <h2>অল্প সময়ের মধ্যেই কল পাবেন</h2>
              <p>আমাদের কাস্টমার কেয়ার প্রতিনিধি <b>{o.phone}</b> নম্বরে কল করে অর্ডারটি কনফার্ম করবেন। ফোনটা কাছে রাখুন।</p>
            </>
          ) : (
            <>
              <h2>{when === "today" ? "আজ" : "আগামীকাল"} সকাল ১০টার পর কল পাবেন</h2>
              <p>আমরা <b>{T.callHours}</b> মধ্যে কল করে অর্ডার কনফার্ম করি। <b>{o.phone}</b> নম্বরে কল যাবে, ফোনটা কাছে রাখুন।</p>
            </>
          )}
          {s.thanks_message && <p>{fillThanks(s.thanks_message, o, s)}</p>}
          <div class="ty-act">
            <h3>{when === "now" ? "অথবা নিজেই যোগাযোগ করুন" : "চাইলে এখনই মেসেজ দিয়ে রাখুন"}</h3>
            {wa && <a href={wa} target="_blank" rel="noopener" class="ty-btn ty-wa">{WA}<span><b>WhatsApp-এ অর্ডার পাঠান</b><small>অর্ডারের তথ্য লেখাই থাকবে</small></span></a>}
            {tel(s) && <a href={`tel:${tel(s)}`} class="ty-btn ty-tel"><Ico n="phone" /><span><b>{tel(s)}</b><small>{when === "now" ? "চাপলেই কল যাবে" : "কল ধরা হয় সকাল ১০টা – রাত ৮টা"}</small></span></a>}
          </div>
        </section>

        <section class="ty-sum">
          <h2>আপনার অর্ডার</h2>
          {items.map((i) => (
            <div class="gd-item"><img src={small(pic(i.product_id ? images[i.product_id] : null))} alt="" width="72" height="72" /><div><b>{i.product_name}</b><small>{i.variant_label && `সাইজ ${bn(i.variant_label)}`}{(i.qty || 1) > 1 ? ` × ${bn(i.qty)}` : ""}</small></div><strong>{taka(i.price * (i.qty || 1))}</strong></div>
          ))}
          <dl class="gd-sum">
            <div><dt>ডেলিভারি ({AREA_LABEL[o.area]})</dt><dd>{taka(o.delivery_charge)}</dd></div>
            {o.discount > 0 && <div><dt>ছাড়</dt><dd>-{taka(o.discount)}</dd></div>}
            {advance > 0 && <div><dt>অগ্রিম পাঠিয়েছেন</dt><dd>-{taka(advance)}</dd></div>}
            <div class="gd-total"><dt>হাতে পেয়ে দেবেন</dt><dd>{taka(due)}</dd></div>
          </dl>
          <p class="gd-addr">{o.name}, {o.phone}<br />{o.address}</p>
        </section>
      </div>
    </div>
  );
};

const views: CustomThemeViews = { Header, Footer, Landing, Thanks };
export default views;
