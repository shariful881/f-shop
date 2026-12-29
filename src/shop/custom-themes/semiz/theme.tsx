/**
 * জয় সেমিজ — এক পণ্যের সাইট।
 * হোম পেজ (আর /p/slug) = এই ল্যান্ডিং: ছবি → সুবিধা → রং → সাইজ চার্ট → কীভাবে অর্ডার → অর্ডার ফর্ম → প্রশ্নোত্তর।
 * দাম, ছবি, সাইজ/রং, ডেলিভারি চার্জ — সব দোকানের অ্যাডমিন থেকে (পণ্য আর সেটিংস)। লেখাগুলো নিচের T-তে।
 * রিভিউ শুধু আসল (দোকানের রিভিউ সিস্টেম থেকে) — বানানো রিভিউ এখানে নেই।
 */
import { raw } from "hono/html";
import { bn, discountPercent, imageUrl, taka, enNum } from "../../lib/format";
import { parseGallery } from "../../lib/products";
import { deliveryCharge } from "../../lib/settings";
import { sanitizeHtml } from "../../lib/sanitize";
import { MadeBy, waHref } from "../../views/pro";
import { ASSET_VERSION } from "../../views/layout";
import { OrderForm, fillThanks } from "../../views/shop";
import type { Product } from "../../lib/products";
import type { CustomThemeViews, FooterProps, HeaderProps, HomeProps, LandingProps, ThanksProps } from "../types";
import { AREA_LABEL } from "../../lib/orders";
import type { Settings } from "../../lib/settings";

/* ---------- লেখা (ক্লায়েন্ট বদলাতে চাইলে এখানেই) ---------- */
const T = {
  bar: "সারা বাংলাদেশে ক্যাশ অন ডেলিভারি · গোপন প্যাকেটে পাঠানো হয়",
  kicker: "তার নেই · হুক নেই · সারাদিন আরাম",
  headline: "জয় সেমিজ — গরমেও আরাম, সারাদিন নিশ্চিন্ত",
  sub: "নরম গেঞ্জি কাপড়ের সিমলেস সেমিজ — মাথা গলিয়ে পরুন, ভুলে যান যে পরে আছেন। ঘরে, অফিসে, বাইরে — কামিজ বা টপসের নিচে বোঝা যায় না।",
  chips: ["তার (wire) নেই", "হুক নেই", "নরম গেঞ্জি কাপড়", "সিমলেস"],
  featTitle: "কেন এই সেমিজ এত আরামের?",
  features: [
    ["air", "নরম গেঞ্জি (রিব) কাপড়", "টানলে বাড়ে, গায়ে নরম লাগে — গরমেও আরাম, ত্বকে ঘষা লাগে না।"],
    ["wave", "সেলাইয়ের দাগ নেই", "এক টুকরো সিমলেস বুনন — পাতলা কামিজ বা টি-শার্টের নিচেও দাগ বোঝা যায় না।"],
    ["nowire", "তার নেই, চাপ নেই", "বুকে লোহার তার নেই — সারাদিন পরে থাকলেও ব্যথা বা দাগ পড়ে না।"],
    ["shirt", "হুক ছাড়া, সহজে পরা", "মাথা গলিয়ে পরুন — পিঠে হুক লাগানোর ঝামেলা নেই।"],
    ["strap", "চওড়া ফিতা আর নিচের বেল্ট", "কাঁধে কেটে বসে না, নিচের চওড়া বেল্ট ঠিক জায়গায় ধরে রাখে।"],
    ["home", "ঘর, অফিস, ঘুম — সবখানে", "প্রতিদিনের ব্যবহার, নামাজ-রান্না-ঘরের কাজ, এমনকি ঘুমের সময়েও আরামদায়ক।"],
  ] as [string, string, string][],
  colorTitle: "পছন্দের রংটা বেছে নিন",
  /** হোমের রং দেখার অংশ — ছবি public/custom-themes/semiz/img/<key>-<f|s|b>.webp */
  viewTitle: "জয় সেমিজ — যেসব রঙে পাওয়া যায়, সামনে-পাশে-পেছনে দেখুন",
  viewColors: [["red", "লাল", "#c8102e"], ["black", "কালো", "#111111"], ["pink", "গোলাপি", "#e8336f"], ["nude", "স্কিন", "#e8bc96"], ["mustard", "মাস্টার্ড", "#d9a21b"]] as [string, string, string][],
  viewSides: [["f", "সামনে"], ["s", "পাশে"], ["b", "পেছনে"]] as [string, string][],
  closeTitle: "কাছ থেকে দেখুন",
  close: [
    ["d-panel", "সামনে কুঁচি দেওয়া নকশা", "বুকে সুন্দর গোল শেপ দেয়, মাঝের বুনন ধরে রাখে।"],
    ["d-fabric", "নরম গেঞ্জি (রিব) কাপড়", "টানলে বাড়ে, গায়ে নরম — সারাদিন পরেও আরাম।"],
    ["d-band", "নিচে মোটা বেল্ট", "ঠিক জায়গায় ধরে রাখে, ওপরে উঠে যায় না।"],
    ["d-strap", "চওড়া ফিতা", "কাঁধে কেটে বসে না, দাগ পড়ে না।"],
    ["d-back", "পেছনে কোনো হুক নেই", "মাথা গলিয়ে পরুন — খোলা-লাগানোর ঝামেলা নেই।"],
  ] as [string, string, string][],
  forTitle: "কাদের জন্য সেমিজ",
  forList: [
    "যাঁরা সারাদিন সাধারণ ব্রা পরে অস্বস্তি বা ব্যথা পান",
    "ঘরের কাজ, অফিস, নামাজ বা ঘুমের সময় আরাম চান যাঁরা",
    "তার আর হুকের চাপ ছাড়া হালকা কিছু খুঁজছেন যাঁরা",
    "কামিজ, টপস বা টি-শার্টের নিচে দাগ ছাড়া পরতে চান যাঁরা",
  ],
  shipTitle: "ডেলিভারি ও পেমেন্ট",
  sizeTitle: "আপনার সাইজ কোনটা?",
  sizeNote: "দুই সাইজের মাঝামাঝি হলে বড়টা নিন — কাপড়টা টানলে বাড়ে। দ্বিধা থাকলে অর্ডারের নোটে আপনার সাধারণ ব্রা সাইজ লিখে দিন, আমরা কল করে মিলিয়ে নেব।",
  /** [সাইজ, মাপ (ইঞ্চি)] — ক্লায়েন্টের দেওয়া (২৩ ডিসেম্বর) */
  sizes: [
    ["M", "৩০ – ৩৪"],
    ["L", "৩৬ – ৪০"],
    ["XL", "৪২ – ৪৪"],
  ] as [string, string][],
  orderTitle: "এখনই অর্ডার করুন",
  privacyTitle: "আপনার গোপনীয়তা আমাদের দায়িত্ব",
  privacy: ["সাদামাটা প্যাকেটে পাঠানো হয় — বাইরে থেকে বোঝা যায় না ভেতরে কী আছে", "আপনার নাম-নম্বর কারও সাথে শেয়ার করা হয় না", "পণ্য হাতে পেয়ে টাকা দিন"],
  faqTitle: "আপনার প্রশ্ন, আমাদের উত্তর",
  faqs: [
    ["আগে কি টাকা দিতে হবে?", "না। পণ্য হাতে পেয়ে ডেলিভারিম্যানকে টাকা দেবেন (ক্যাশ অন ডেলিভারি)।"],
    ["প্যাকেট দেখে কি বোঝা যাবে ভেতরে কী আছে?", "না। সাধারণ সাদামাটা প্যাকেটে পাঠানো হয়, বাইরে পণ্যের নাম বা ছবি থাকে না।"],
    ["আমার সাইজ কোনটা বুঝব কীভাবে?", "বুকের মাপ ৩০–৩৪ ইঞ্চি হলে M, ৩৬–৪০ হলে L, ৪২–৪৪ হলে XL। দ্বিধা থাকলে নোটে লিখুন বা কল করুন।"],
    ["এটা কি গরমে পরা যায়?", "হ্যাঁ। নরম গেঞ্জি কাপড়, তার বা প্যাড নেই — তাই গরমেও আরামে পরা যায়।"],
    ["ধুলে কি নষ্ট হয়?", "হাতে ঠান্ডা পানিতে ধুয়ে ছায়ায় শুকালে অনেকদিন ভালো থাকে। নিংড়াবেন না, ইস্ত্রি করবেন না।"],
  ] as [string, string][],
};

/**
 * পণ্যভেদে আলাদা "কাছ থেকে দেখুন" আর প্রশ্নোত্তর — পণ্যের slug দিয়ে বাছা হয়, না মিললে সেমিজের (T.close, T.faqs)।
 * ৪ পিসের লেস ব্রা: পেছনে হুক আছে, তাই সেমিজের "হুক নেই"/"গেঞ্জি কাপড়" লেখা সেখানে দেখানো যাবে না।
 */
type Kit = { close: [string, string, string][]; faqs: [string, string][] };
const KITS: Record<string, Kit> = {
  lace: {
    close: [
      ["lc-lace", "নকশাদার লেসের কাপ", "দুই পাশে ফুলেল লেস — দেখতে সুন্দর, গায়ে নরম।"],
      ["lc-charm", "সামনে সোনালি ফুলের দুল", "ছোট্ট সোনালি নকশা — সাধারণ ব্রা থেকে আলাদা লুক।"],
      ["lc-strap", "চওড়া ফিতা", "কাঁধে কেটে বসে না, দাগ পড়ে না।"],
      ["lc-hook", "পেছনে ৩ ধাপের হুক", "নিজের মাপমতো টাইট বা ঢিলা করে নিন।"],
      ["lc-band", "নিচে চওড়া বেল্ট", "ঠিক জায়গায় ধরে রাখে, ওপরে উঠে যায় না।"],
    ],
    faqs: [
      ["আগে কি টাকা দিতে হবে?", "না। পণ্য হাতে পেয়ে ডেলিভারিম্যানকে টাকা দেবেন (ক্যাশ অন ডেলিভারি)।"],
      ["প্যাকেটে কোন কোন রং থাকে?", "৪টা রং — কালো, লাল, মেরুন আর পিচ। প্রতি রঙের একটা করে।"],
      ["প্যাকেট দেখে কি বোঝা যাবে ভেতরে কী আছে?", "না। সাধারণ সাদামাটা প্যাকেটে পাঠানো হয়, বাইরে পণ্যের নাম বা ছবি থাকে না।"],
      ["আমার সাইজ কোনটা বুঝব কীভাবে?", "বুকের মাপ ৩০–৩৪ ইঞ্চি হলে M, ৩৬–৪০ হলে L, ৪২–৪৪ হলে XL। পেছনের ৩ ধাপের হুকে একটু টাইট-ঢিলাও করা যায়। দ্বিধা থাকলে নোটে লিখুন বা কল করুন।"],
      ["ধুলে কি নষ্ট হয়?", "হাতে ঠান্ডা পানিতে ধুয়ে ছায়ায় শুকালে অনেকদিন ভালো থাকে। নিংড়াবেন না, ইস্ত্রি করবেন না।"],
    ],
  },
};
const KIT_BY_SLUG: Record<string, keyof typeof KITS> = { "semiz-4-piece-combo-offer": "lace" };
const kitFor = (slug?: string): Kit => KITS[KIT_BY_SLUG[slug ?? ""] ?? ""] ?? { close: T.close, faqs: T.faqs };

/* ---------- ছোট আইকন (লাইন) ---------- */
const ICON: Record<string, string> = {
  air: '<path d="M3 8h10a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
  wave: '<path d="M2 12c2.5-4 5-4 7.5 0s5 4 7.5 0 3.5-3 5-2"/>',
  nowire: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  shirt: '<path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3c-.5 1.5-2 2.5-4 2.5S8.5 4.5 8 3z"/>',
  strap: '<path d="M7 3v8a5 5 0 0 0 10 0V3"/><path d="M4 21h16"/><path d="M4 17h16"/>',
  home: '<path d="m3 11 9-7 9 7"/><path d="M5 10v10h14V10"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  truck: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  box: '<path d="m3 7 9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
  pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
};
const Ico = ({ n }: { n: string }) => raw(`<svg class="sz-ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] ?? ""}</svg>`);

/* ---------- হেডার: লোগো + কল + অর্ডার বাটন (এক পণ্যের সাইট — মেনু/কার্ট লাগে না) ---------- */
const Header = ({ s }: HeaderProps) => {
  const phone = (s.contact_phone || "").replace(/[^\d+]/g, "");
  return (
    <>
      <div class="sz-bar">{T.bar}</div>
      <header class="sz-head">
        <div class="sz-wrap sz-head-in">
          <a href="/" class="sz-logo">
            {s.logo ? <img src={imageUrl(s.logo)} alt={s.site_name || ""} height="40" /> : <span>{s.site_name || "জয় সেমিজ"}</span>}
          </a>
          <div class="sz-head-btns">
            {phone && <a href={`tel:${phone}`} class="sz-call" aria-label="কল করুন"><Ico n="phone" /><span>{s.contact_phone}</span></a>}
            <a href="/#products" class="sz-btn sz-btn-sm">অর্ডার করুন</a>
          </div>
        </div>
      </header>
    </>
  );
};

/* ---------- ফুটার: সাদামাটা, মাঝখানে সাজানো — ভরসার সারি, লোগো, যোগাযোগ, লিংক ---------- */
const Footer = ({ s, pages = [] }: FooterProps) => {
  const phone = (s.contact_phone || "").replace(/[^\d+]/g, "");
  const wa = waHref(s);
  const name = s.site_name || "সেমিজ কালেকশন";
  const tag = (s.seo_title || "").split(" — ")[1]?.trim() || "নারীদের প্রতিদিনের আরামের সঙ্গী";
  return (
    <footer class="sz-foot">
      <div class="sz-wrap">
        <ul class="sz-foot-trust">
          <li><Ico n="cash" /><b>ক্যাশ অন ডেলিভারি</b><span>হাতে পেয়ে টাকা</span></li>
          <li><Ico n="lock" /><b>গোপন প্যাকেট</b><span>বাইরে থেকে বোঝা যায় না</span></li>
          <li><Ico n="truck" /><b>সারা দেশে ডেলিভারি</b><span>৬৪ জেলায়</span></li>
        </ul>
        <div class="sz-foot-brand">
          {s.logo ? <img src={imageUrl(s.logo)} alt={name} height="52" loading="lazy" /> : <b class="sz-foot-name">{name}</b>}
          {!s.logo && <p>{tag}</p>}
        </div>
        <div class="sz-foot-contact">
          {phone && <a href={`tel:${phone}`} class="sz-foot-btn"><Ico n="phone" />{s.contact_phone}</a>}
          {wa && <a href={wa} target="_blank" rel="noopener" class="sz-foot-btn sz-foot-wa">WhatsApp</a>}
          {s.facebook_page && <a href={s.facebook_page} target="_blank" rel="noopener" class="sz-foot-btn">ফেসবুক পেজ</a>}
        </div>
        <nav class="sz-foot-links" aria-label="ফুটার লিংক">
          <a href="/">হোম</a>
          <a href="/track">অর্ডার ট্র্যাক করুন</a>
          {pages.map((x) => <a href={x.href ?? `/page/${x.slug}`}>{x.title}</a>)}
        </nav>
      </div>
      <div class="sz-foot-bottom">
        <span>© {bn(new Date().getFullYear())} {name} · সর্বস্বত্ব সংরক্ষিত</span>
        <MadeBy />
      </div>
    </footer>
  );
};

/* ---------- রং আর সাইজ — দুই সারিতে বাছাই (জাভাস্ক্রিপ্ট না চললে মূল টাইলগুলোই দেখায়) ---------- */
const isSize = (xs: string[]) => xs.every((x) => /^(X{0,3}S|M|X{0,3}L|\d{2})$/i.test(x));

function splitVariants(labels: string[]): { sizes: string[]; colors: string[] } | null {
  const parts = labels.map((l) => l.split(" / ").map((x) => x.trim()));
  if (!parts.length) return null;
  // শুধু সাইজ (যেমন কম্বো — রং মেশানো থাকে): M / L / XL
  if (parts.every((p) => p.length === 1) && isSize(parts.map((p) => p[0]!))) return { sizes: parts.map((p) => p[0]!), colors: [] };
  if (parts.some((p) => p.length !== 2)) return null;
  const uniq = (i: number) => [...new Set(parts.map((p) => p[i]!))];
  const a = uniq(0), b = uniq(1);
  // সাইজের সারি = যেটায় M/L/XL ধরনের মান
  if (isSize(a)) return { sizes: a, colors: b };
  if (isSize(b)) return { sizes: b, colors: a };
  return { sizes: a, colors: b };
}

const PICKER_JS = `(function(){var f=document.getElementById("order-form");var w=document.querySelector("[data-sz-pick]");if(!f||!w)return;
var box=f.querySelector("[data-vt]");if(!box)return;box.classList.add("sz-hide-vt");w.hidden=false;w.classList.add("sz-need");
var sel={size:"",color:""};var order=w.getAttribute("data-order");var one=w.getAttribute("data-dims")==="1";
function apply(){w.querySelectorAll("[data-k]").forEach(function(b){b.classList.toggle("on",sel[b.dataset.k]===b.dataset.v)});
if(!sel.size||(!one&&!sel.color))return;var want=one?sel.size:order==="cs"?sel.color+" / "+sel.size:sel.size+" / "+sel.color;
var hit=null;f.querySelectorAll("input[name=variant_id]").forEach(function(r){if(r.dataset.label===want)hit=r});
var msg=w.querySelector("[data-sz-msg]");
if(hit&&!hit.disabled){hit.checked=true;hit.dispatchEvent(new Event("change",{bubbles:true}));w.classList.remove("sz-need");var h=w.querySelector("[data-sz-hint]");if(h)h.textContent="✓ বাছাই: "+want;msg.textContent="✓ বাছাই: "+want;msg.className="sz-pick-msg ok"}
else{f.querySelectorAll("input[name=variant_id]").forEach(function(r){r.checked=false});msg.textContent=one?"এই সাইজ এখন স্টকে নেই — অন্যটা বাছুন":"এই সাইজ-রং এখন স্টকে নেই — অন্যটা বাছুন";msg.className="sz-pick-msg bad"}}
w.addEventListener("click",function(e){var b=e.target.closest("[data-k]");if(!b)return;e.preventDefault();sel[b.dataset.k]=b.dataset.v;apply()});
document.querySelectorAll("[data-sz-color]").forEach(function(a){a.addEventListener("click",function(){sel.color=a.getAttribute("data-sz-color");apply()})});
var c=f.querySelector("input[name=variant_id]:checked");if(c){var p=c.dataset.label.split(" / ");if(one){sel.size=p[0]}else if(order==="cs"){sel.color=p[0];sel.size=p[1]}else{sel.size=p[0];sel.color=p[1]}apply()}
f.addEventListener("submit",function(e){if(f.querySelector("input[name=variant_id]")&&!f.querySelector("input[name=variant_id]:checked")){e.preventDefault();e.stopImmediatePropagation();w.classList.add("sz-pick-err");w.scrollIntoView({behavior:"smooth",block:"center"});setTimeout(function(){w.classList.remove("sz-pick-err")},1600)}},true);
})();
(function(){var t=document.querySelector("[data-sz-track]");if(!t)return;var g=t.closest(".sz-gal"),dots=g.querySelectorAll("[data-sz-dot]"),th=document.querySelectorAll("[data-sz-thumb]"),n=t.children.length,cur=0,timer=0,stop=false;
// সব ছবি একই মাপে: প্রথম ছবির অনুপাতে ফ্রেম, বাকিগুলো সেই ফ্রেমে কেটে (cover)
var f=t.children[0];function ratio(){if(f&&f.naturalWidth){t.style.aspectRatio=f.naturalWidth+"/"+f.naturalHeight;g.classList.add("sz-even")}}f&&(f.complete?ratio():f.addEventListener("load",ratio));
function mark(i){cur=i;dots.forEach(function(d,j){d.classList.toggle("on",j===i)});th.forEach(function(b,j){b.classList.toggle("on",j===i)})}
function go(i){i=(i+n)%n;t.scrollTo({left:i*t.clientWidth,behavior:"smooth"});mark(i)}
t.addEventListener("scroll",function(){mark(Math.round(t.scrollLeft/t.clientWidth))},{passive:true});
dots.forEach(function(d,j){d.addEventListener("click",function(){halt();go(j)})});th.forEach(function(b,j){b.addEventListener("click",function(){halt();go(j)})});
var pv=g.querySelector("[data-sz-prev]"),nx=g.querySelector("[data-sz-next]");pv&&pv.addEventListener("click",function(){halt();go(cur-1)});nx&&nx.addEventListener("click",function(){halt();go(cur+1)});
// নিজে থেকে স্লাইড — ক্রেতা ছুঁলে/চাপলে থামে; কম-নড়াচড়া সেটিংয়ে বা পেজ লুকানো থাকলে চলে না
function halt(){stop=true;clearInterval(timer)}
if(n>1&&!matchMedia("(prefers-reduced-motion: reduce)").matches){timer=setInterval(function(){if(!stop&&!document.hidden&&t.getBoundingClientRect().bottom>0)go(cur+1)},3500);
["touchstart","pointerdown","wheel"].forEach(function(e){t.addEventListener(e,halt,{passive:true})})}})();
(function(){var b=document.querySelector(".sz-sticky"),o=document.getElementById("order");if(!b||!o||!window.IntersectionObserver)return;
new IntersectionObserver(function(e){b.style.display=e[0].isIntersecting?"none":""}).observe(o)})();`;

/** স্ক্রলে অংশগুলো একে একে ভেসে ওঠে — JS না চললে বা কম-নড়াচড়া চাইলে সব সাথে সাথে দেখা যায় */
const REVEAL_JS = `(function(){if(!window.IntersectionObserver||matchMedia("(prefers-reduced-motion: reduce)").matches)return;requestAnimationFrame(function(){
var sel=".sz-sec .sz-h2,.sz-pcard,.sz-view-main,.sz-view-ctl,.sz-close-card,.sz-cs-head,.sz-feat,.sz-for li,.sz-size,.sz-ship>div,.sz-faq,.sz-endcta .sz-wrap,.sz-dcard,.sz-offer";
var els=[].slice.call(document.querySelectorAll(sel)).filter(function(e){return !e.closest("#order")&&e.getBoundingClientRect().top>innerHeight*.9});
els.forEach(function(e){var p=e.parentElement,i=[].indexOf.call(p.children,e);e.style.transitionDelay=Math.min(i,5)*90+"ms";e.classList.add("sz-rv")});
var io=new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}})},{rootMargin:"0px 0px -8% 0px"});
els.forEach(function(e){io.observe(e)})})})();`;

const VIEW_JS = `(function(){var v=document.querySelector("[data-sz-view]");if(!v)return;var img=v.querySelector("[data-sz-view-img]"),cap=v.querySelector("[data-sz-view-cap]"),c=v.dataset.c,d="f";
function go(){img.src="/custom-themes/semiz/img/"+c+"-"+d+".webp?v="+v.dataset.v;v.querySelectorAll("[data-c]").forEach(function(b){if(b!==v)b.classList.toggle("on",b.dataset.c===c)});v.querySelectorAll("[data-d]").forEach(function(b){b.classList.toggle("on",b.dataset.d===d)});var a=v.querySelector('[data-c="'+c+'"]:not([data-sz-view])'),e=v.querySelector('[data-d="'+d+'"]');if(cap&&a&&e)cap.textContent=a.dataset.n+" · "+e.textContent;img.alt=cap?cap.textContent:""}
var auto=!matchMedia("(prefers-reduced-motion: reduce)").matches,seen=false,tm;
var cs=[].map.call(v.querySelectorAll("button[data-c]"),function(b){return b.dataset.c}),ds=[].map.call(v.querySelectorAll("button[data-d]"),function(b){return b.dataset.d});
function step(){if(!auto||!seen)return;var j=ds.indexOf(d);if(j<ds.length-1)d=ds[j+1];else{d=ds[0];c=cs[(cs.indexOf(c)+1)%cs.length]}img.classList.add("sz-fade");setTimeout(function(){go();img.classList.remove("sz-fade")},180)}
if(auto&&cs.length&&ds.length){tm=setInterval(step,2600);if("IntersectionObserver"in window)new IntersectionObserver(function(es){seen=es[0].isIntersecting}).observe(v);else seen=true}
v.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;auto=false;clearInterval(tm);if(b.dataset.c)c=b.dataset.c;if(b.dataset.d)d=b.dataset.d;go()});
v.querySelectorAll("[data-c]").forEach(function(b){if(b.dataset.c&&b!==v){var i=new Image();i.src="/custom-themes/semiz/img/"+b.dataset.c+"-f.webp?v="+v.dataset.v}})})();`;

/** সাইজ বোতামের ছোট ভেক্টর আইকন — সেমিজের আকার */
const SizeIcon = () => raw('<svg class="sz-size-ic" viewBox="0 0 32 32" aria-hidden="true"><path d="M10 4v7c0 1.2-1.6 2-2.6 3.2C6.4 15.5 6 17.4 6 19.5V25c0 .8.6 1.4 1.4 1.4h17.2c.8 0 1.4-.6 1.4-1.4v-5.5c0-2.1-.4-4-1.4-5.3C23.6 13 22 12.2 22 11V4"/><path d="M10 11c2.2 3.6 9.8 3.6 12 0"/><path d="M6.2 21.5h19.6"/></svg>');
/** সাইজ চার্ট থেকে ছোট ইঙ্গিত (যেমন ৩২–৩৪) */
const sizeHint = (x: string) => T.sizes.find(([k]) => k.toUpperCase() === x.toUpperCase())?.[1] ?? "";


/* ---------- দুই পেজেই যে অংশগুলো ---------- */
const Features = () => (
  <section class="sz-sec">
    <div class="sz-wrap">
      <h2 class="sz-h2">{T.featTitle}</h2>
      <div class="sz-feats">
        {T.features.map(([ic, t, d]) => (
          <div class="sz-feat"><span class="sz-feat-ic"><Ico n={ic} /></span><div><h3>{t}</h3><p>{d}</p></div></div>
        ))}
      </div>
    </div>
  </section>
);
const SizeChart = () => (
  <section class="sz-sec">
    <div class="sz-wrap sz-narrow">
      <h2 class="sz-h2">{T.sizeTitle}</h2>
      <table class="sz-size">
        <thead><tr><th>সাইজ</th><th>মাপ (ইঞ্চি)</th></tr></thead>
        <tbody>{T.sizes.map(([a, b]) => <tr><td><b>{a}</b></td><td>{b}</td></tr>)}</tbody>
      </table>
      <p class="sz-note">{T.sizeNote}</p>
    </div>
  </section>
);
const Faq = ({ s, faqs = T.faqs }: { s: Settings; faqs?: [string, string][] }) => (
  <section class="sz-sec sz-soft">
    <div class="sz-wrap sz-narrow">
      <h2 class="sz-h2">{T.faqTitle}</h2>
      {[...faqs, ["কতদিনে পাব?", `ঢাকার ভিতরে ${s.delivery_time_inside || "সাধারণত ১–২ দিন"}, ঢাকার বাইরে ${s.delivery_time_outside || "সাধারণত ২–৪ দিন"}।`]].map(([q, a]) => <details class="sz-faq"><summary>{q}</summary><p>{a}</p></details>)}
    </div>
  </section>
);

/* ---------- পণ্যের বিবরণ → অ্যাপের মতো কার্ড ----------
 * এডিটরের HTML (আগে থেকেই sanitize করা) <h2>/<h3> ধরে ভাগ; প্রতিটা ভাগ একটা কার্ড, শিরোনামের কথা দেখে আইকন।
 * "নাম: মান" ধরনের লিস্ট → তথ্যের সারি; "<b>শিরোনাম:</b> কথা" অনুচ্ছেদ → ছোট সুবিধার টাইল;
 * "অফার" দিয়ে শুরু অনুচ্ছেদ → নিচে রঙিন অফার ব্যানার + অর্ডার বাটন। বাকি HTML যেমন আছে।
 */
function iconFor(title: string): string {
  if (/যাদের|কার জন্য|কাদের/.test(title)) return "users";
  if (/তথ্য|বিবরণ|স্পেসিফিক|মাপ/.test(title)) return "info";
  if (/কেন|পার্থক্য|সুবিধা|বিশেষ/.test(title)) return "spark";
  if (/ধোয়া|যত্ন/.test(title)) return "wave";
  return "check";
}
const MORE_ICON: Record<string, string> = {
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.5a3 3 0 0 1 0 5.6"/><path d="M18 14.3c1.8.8 3 2.7 3 4.9"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5v.5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m6 6 2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
  gift: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18"/><path d="M12 8C10 4 6.5 4.5 7 7c.3 1.3 2.5 1 5 1 2.5 0 4.7.3 5-1 .5-2.5-3-3-5 1z"/>',
};
const CIco = ({ n }: { n: string }) => raw(`<svg class="sz-ic" viewBox="0 0 24 24" aria-hidden="true">${MORE_ICON[n] ?? ICON[n] ?? ICON.check}</svg>`);

const stripTags = (h: string) => h.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();

function cardBody(body: string): string {
  // "নাম: মান" লিস্ট → তথ্যের সারি
  body = body.replace(/<ul>([\s\S]*?)<\/ul>/g, (all, inner: string) => {
    const items = [...inner.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]!);
    if (items.length && items.every((x) => /^[^<:]{1,30}:\s*\S/.test(stripTags(x)))) {
      return `<dl class="sz-spec">${items.map((x) => {
        const t = stripTags(x); const i = t.indexOf(":");
        return `<div><dt>${t.slice(0, i).trim()}</dt><dd>${t.slice(i + 1).trim()}</dd></div>`;
      }).join("")}</dl>`;
    }
    return `<ul class="sz-ticks">${items.map((x) => `<li>${ICON_CHECK}<span>${x}</span></li>`).join("")}</ul>`;
  });
  // "<b>শিরোনাম:</b> কথা" অনুচ্ছেদগুলো → টাইল
  body = body.replace(/(?:<p><b>[^<]{1,40}:?<\/b>:?\s*[\s\S]*?<\/p>\s*)+/g, (block) => {
    const tiles = [...block.matchAll(/<p><b>([^<]{1,40}?):?<\/b>:?\s*([\s\S]*?)<\/p>/g)].map((m) => `<div class="sz-tile"><b>${m[1]}</b><span>${m[2]}</span></div>`);
    return `<div class="sz-tiles">${tiles.join("")}</div>`;
  });
  return body;
}
const ICON_CHECK = `<svg class="sz-ic" viewBox="0 0 24 24" aria-hidden="true">${ICON.check}</svg>`;

const DetailCards = ({ html }: { html: string }) => {
  // অফারের অনুচ্ছেদ আলাদা করে নিচে ব্যানারে
  let offer = "";
  html = html.replace(/<p>(?:<b>)?\s*অফার[\s\S]*?<\/p>/, (m) => { offer = m.replace(/^<p>|<\/p>$/g, "").replace(/<b>\s*অফার:?\s*<\/b>:?\s*/, ""); return ""; });
  const parts = html.split(/<h[23]>/).map((x) => x.trim()).filter(Boolean);
  const cards = parts.map((part) => {
    const m = /^([\s\S]*?)<\/h[23]>([\s\S]*)$/.exec(part);
    return m ? { title: stripTags(m[1]!), body: m[2]!.trim() } : { title: "", body: part };
  }).filter((c) => c.title || stripTags(c.body));
  return (
    <section class="sz-sec sz-soft sz-dsec">
      <div class="sz-wrap sz-narrow">
        <div class="sz-dcards">
          {cards.map((c, i) => (
            <article class="sz-dcard">
              {c.title && <h2 class="sz-dcard-h"><span class="sz-dcard-ic"><CIco n={iconFor(c.title)} /></span>{c.title}<small>{bn(i + 1)}/{bn(cards.length)}</small></h2>}
              <div class="sz-dcard-b" dangerouslySetInnerHTML={{ __html: cardBody(c.body) }} />
            </article>
          ))}
        </div>
        {offer && (
          <div class="sz-offer">
            <span class="sz-offer-ic"><CIco n="gift" /></span>
            <div><b>বিশেষ অফার</b><p dangerouslySetInnerHTML={{ __html: offer }} /></div>
            <a href="#order" class="sz-btn">অর্ডার করুন</a>
          </div>
        )}
      </div>
    </section>
  );
};

/* ---------- শুধু হোমের তথ্য অংশ ---------- */
const IMG = (n: string) => `/custom-themes/semiz/img/${n}.webp?v=${ASSET_VERSION}`;
const ColorViewer = () => {
  const [c0, n0] = T.viewColors[0];
  return (
    <section class="sz-sec" id="colors">
      <div class="sz-wrap">
        <h2 class="sz-h2">{T.viewTitle}</h2>
        <div class="sz-view" data-sz-view data-c={c0} data-v={ASSET_VERSION}>
          <figure class="sz-view-main">
            <img data-sz-view-img src={IMG(`${c0}-f`)} alt={`${n0} · সামনে`} width="600" height="1064" loading="lazy" />
            <figcaption data-sz-view-cap>{n0} · সামনে</figcaption>
          </figure>
          <div class="sz-view-ctl">
            <b>রং</b>
            <div class="sz-view-colors">
              {T.viewColors.map(([k, n, hex], i) => (
                <button type="button" data-c={k} data-n={n} class={i === 0 ? "on" : ""} aria-label={n}>
                  <i style={`background:${hex}`} /><span>{n}</span>
                </button>
              ))}
            </div>
            <b>দিক</b>
            <div class="sz-view-sides">
              {T.viewSides.map(([k, n], i) => <button type="button" data-d={k} class={i === 0 ? "on" : ""}>{n}</button>)}
            </div>
            <p class="sz-note">ছবিতে রং পর্দাভেদে একটু আলাদা লাগতে পারে।</p>
          </div>
        </div>
      </div>
    </section>
  );
};
const CloseUp = () => (
  <section class="sz-sec sz-soft">
    <div class="sz-wrap">
      <h2 class="sz-h2">জয় সেমিজ — {T.closeTitle}</h2>
      <div class="sz-close">
        {T.close.map(([img, t, d]) => (
          <figure class="sz-close-card">
            <img src={IMG(img)} alt={t} width="340" height="340" loading="lazy" decoding="async" />
            <figcaption><b>{t}</b><span>{d}</span></figcaption>
          </figure>
        ))}
      </div>
    </div>
  </section>
);
const ForWho = () => (
  <section class="sz-sec">
    <div class="sz-wrap sz-narrow">
      <h2 class="sz-h2">{T.forTitle}</h2>
      <ul class="sz-for">{T.forList.map((x) => <li><Ico n="check" />{x}</li>)}</ul>
    </div>
  </section>
);
const Shipping = ({ s }: { s: Settings }) => {
  const inside = deliveryCharge(s, "inside");
  const outside = deliveryCharge(s, "outside");
  return (
    <section class="sz-sec sz-soft">
      <div class="sz-wrap sz-narrow">
        <h2 class="sz-h2">{T.shipTitle}</h2>
        <div class="sz-ship">
          <div><Ico n="truck" /><b>ঢাকার ভিতরে</b><strong>{taka(inside)}</strong><small>{s.delivery_time_inside || "সাধারণত ১–২ দিন"}</small></div>
          <div><Ico n="truck" /><b>ঢাকার বাইরে</b><strong>{taka(outside)}</strong><small>{s.delivery_time_outside || "সাধারণত ২–৪ দিন"}</small></div>
        </div>
        <ul class="sz-for sz-ship-list">
          <li><Ico n="cash" />আগে কোনো টাকা লাগবে না — পণ্য হাতে পেয়ে টাকা দিন</li>
          <li><Ico n="lock" />সাদামাটা গোপন প্যাকেটে পাঠানো হয়, বাইরে থেকে বোঝা যায় না</li>
          <li><Ico n="phone" />অর্ডারের পর আমরা কল করে নিশ্চিত করি</li>
        </ul>
      </div>
    </section>
  );
};
const EndCta = ({ s }: { s: Settings }) => {
  const phone = (s.contact_phone || "").replace(/[^\d+]/g, "");
  return (
    <section class="sz-sec sz-endcta">
      <div class="sz-wrap sz-narrow">
        <h2>আজই আরামের সঙ্গী বেছে নিন</h2>
        <p>পছন্দের প্যাকেজ বাছুন, সাইজ দিন — বাকিটা আমরা দেখছি।</p>
        <a href="#products" class="sz-btn sz-btn-lg">প্যাকেজ দেখুন</a>
        {phone && <a href={`tel:${phone}`} class="sz-endcall"><Ico n="phone" />প্রশ্ন থাকলে কল করুন: {s.contact_phone}</a>}
      </div>
    </section>
  );
};

/** পণ্যের পেজের "কাছ থেকে দেখুন" — নম্বরসহ কার্ড; মোবাইলে দুই কলাম (শেষেরটা পুরো চওড়া), বড় পর্দায় পাঁচ কলাম */
const toBn = (n: number) => String(n).padStart(2, "0").replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);
const CloseUpCards = ({ items = T.close }: { items?: [string, string, string][] }) => (
  <section class="sz-sec sz-cs">
    <div class="sz-wrap">
      <div class="sz-cs-head">
        <span class="sz-cs-kick">খুঁটিনাটি</span>
        <h2 class="sz-h2">{T.closeTitle}</h2>
        <p>প্রতিটা অংশ কেমন, নিজের চোখে দেখে নিন</p>
      </div>
      <div class="sz-cs-track" data-sz-cs>
        {items.map(([img, t, d], i) => (
          <figure class="sz-cs-card">
            <div class="sz-cs-img">
              <img src={IMG(img)} alt={t} width="340" height="340" loading="lazy" decoding="async" />
              <span class="sz-cs-no">{toBn(i + 1)}</span>
            </div>
            <figcaption><b>{t}</b><span>{d}</span></figcaption>
          </figure>
        ))}
      </div>
    </div>
  </section>
);

/* ---------- হোম পেজের শোকেস: প্রতিটা কম্বো আলাদা কার্ডে — নাম/দাম সরাসরি পণ্য থেকে ---------- */
type Show = { kicker: string; title: string; note: string; imgs: string[] };
const SHOW: Record<string, Show> = {
  "semiz-3-piece-combo-offer": { kicker: "জয় সেমিজ", title: "৩ পিস কম্বো", note: "তার নেই · হুক নেই · গেঞ্জি কাপড়", imgs: ["red-f", "black-f", "pink-f"] },
  "semiz-4-piece-combo-offer": { kicker: "লেস সেমিজ", title: "৪ পিস কম্বো", note: "সোনালি নকশা · চওড়া ফিতা", imgs: ["lace-red", "lace-black", "lace-maroon", "lace-peach"] },
};
const Showcase = ({ items }: { items: Product[] }) => (
  <div class={`sz-show sz-show-${Math.min(items.length, 2)}`}>
    {items.slice(0, 2).map((x, i) => {
      const sh = SHOW[x.slug];
      const lcp = i === 0 ? { fetchpriority: "high" as const } : { loading: "lazy" as const };
      return (
        <a href={`/${x.slug}`} class="sz-show-card">
          {sh && <span class="sz-show-badge"><b data-show-n>{bn(1)}/{bn(sh.imgs.length)}</b><small>কম্বো অফার</small></span>}
          <span class="sz-show-fan">
            {sh ? (
              <>
                {/* ঘুরন্ত পাখা: পাশের ছবি সরে এসে মাঝের ফ্রেমে বসে, মাঝেরটা অন্য পাশে যায় */}
                <span class="sz-fan" data-show>
                  {sh.imgs.map((k, n) => {
                    const t = sh.imgs.length;
                    const pos = n === 0 ? "pc" : n === 1 ? "pr" : n === t - 1 ? "pl" : "ph";
                    return <img class={`sz-fc ${pos}`} src={IMG(k)} alt={n === 0 ? x.name : ""} width="420" height="525" {...(n === 0 ? lcp : { loading: "lazy" as const })} />;
                  })}
                </span>
                <span class="sz-show-dots" aria-hidden="true">{sh.imgs.map((_, n) => <i class={n === 0 ? "on" : ""} />)}</span>
              </>
            ) : <img class="f-one" src={imageUrl(x.image)} alt={x.name} width="400" height="500" {...lcp} />}
          </span>
          <span class="sz-show-info">
            {sh ? <><small>{sh.kicker}</small><b>{sh.title}</b><em>{sh.note}</em></> : <b class="sz-show-name">{x.name}</b>}
            <span class="sz-show-price">
              <strong>{taka(x.price)}</strong>
              {x.compare_price && x.compare_price > x.price && <del>{taka(x.compare_price)}</del>}
            </span>
            <span class="sz-show-btn">অর্ডার করুন →</span>
          </span>
        </a>
      );
    })}
  </div>
);

/** শোকেস স্লাইড: প্রতিটা ফ্রেমে ৩ সেকেন্ড পরপর পরের পিস, ব্যাজের সংখ্যা লাফিয়ে বদলায়; দুই কার্ড একটু আগে-পরে */
const SHOW_JS = `(function(){if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;var B="০১২৩৪৫৬৭৮৯",bn=function(n){return String(n).replace(/\\d/g,function(d){return B[d]})};document.querySelectorAll("[data-show]").forEach(function(f,k){var im=f.querySelectorAll("img"),card=f.closest(".sz-show-card"),dt=card.querySelectorAll(".sz-show-dots i"),nb=card.querySelector("[data-show-n]"),i=0,t=im.length;if(t<2)return;var place=function(){for(var j=0;j<t;j++){var d=(j-i+t)%t,c=d===0?"pc":d===1?"pr":d===t-1?"pl":"ph";im[j].className="sz-fc "+c}};setTimeout(function(){setInterval(function(){i=(i+1)%t;place();dt.forEach(function(x,j){x.classList.toggle("on",j===i)});if(nb){nb.textContent=bn(i+1)+"/"+bn(t);var bd=nb.parentNode;bd.classList.remove("pop");void bd.offsetWidth;bd.classList.add("pop")}},3000)},k*1500)})})();`;

/* ---------- হোম পেজ: সব কম্বো/পণ্য, প্রতিটা নিজের অর্ডার পেজে যায় ---------- */
const Home = ({ s, all = [] }: HomeProps) => {
  const hero = all[0];
  return (
    <div class="sz">
      <section class="sz-hero sz-home-hero">
        <div class="sz-wrap sz-hero-in">
          <div class="sz-hero-text">
            <small class="sz-kicker">{T.kicker}</small>
            <h1>{s.seo_title || T.headline}</h1>
            <p class="sz-lead">{s.seo_description || T.sub}</p>
            <ul class="sz-chips">{T.chips.map((x) => <li><Ico n="check" />{x}</li>)}</ul>
            <a href="#products" class="sz-btn sz-btn-lg">পছন্দের প্যাকেজ বাছুন</a>
            <div class="sz-mini-trust">
              <span><Ico n="cash" />হাতে পেয়ে টাকা</span>
              <span><Ico n="lock" />গোপন প্যাকেট</span>
              <span><Ico n="truck" />সারা দেশে ডেলিভারি</span>
            </div>
          </div>
          {s.banner_1 ? (
            <div class="sz-gal">
              <div class="sz-track"><img src={imageUrl(s.banner_1)} alt={s.site_name || ""} width="800" height="1000" fetchpriority="high" /></div>
            </div>
          ) : hero && <Showcase items={all} />}
        </div>
      </section>

      <section id="products" class="sz-sec sz-soft sz-products">
        <div class="sz-wrap">
          <h2 class="sz-h2">আমাদের প্যাকেজগুলো</h2>
          {all.length === 0 ? <p class="sz-note">শীঘ্রই আসছে।</p> : (
            <div class="sz-pgrid">
              {all.map((x) => {
                const off = discountPercent(x.price, x.compare_price);
                return (
                  <a href={`/${x.slug}`} class="sz-pcard">
                    <span class="sz-pcard-img">
                      <img src={imageUrl(x.image)} alt={x.name} width="600" height="750" loading="lazy" />
                      {off > 0 && <em class="sz-off">{bn(off)}% ছাড়</em>}
                    </span>
                    <span class="sz-pcard-body">
                      <b>{x.name}</b>
                      {x.short_desc && <small>{x.short_desc}</small>}
                      <span class="sz-pcard-price">
                        <strong>{taka(x.price)}</strong>
                        {x.compare_price && x.compare_price > x.price && <del>{taka(x.compare_price)}</del>}
                      </span>
                      <span class="sz-btn sz-pcard-btn">অর্ডার করুন</span>
                    </span>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <ColorViewer />
      <CloseUp />
      <Features />
      <ForWho />
      <SizeChart />
      <Shipping s={s} />
      <Faq s={s} />
      <EndCta s={s} />
      {all.length > 0 && <a href="#products" class="sz-sticky">পছন্দের প্যাকেজ বাছুন</a>}
      <script dangerouslySetInnerHTML={{ __html: VIEW_JS + REVEAL_JS + SHOW_JS }} />
    </div>
  );
};

/* ---------- ল্যান্ডিং (প্রতিটা পণ্যের নিজের অর্ডার পেজ) ---------- */
const Landing = ({ p, variants = [], settings: s, form, closed, cfg, reviews }: LandingProps) => {
  const imgs = [p.image, ...parseGallery(p.gallery_json)].filter((k, i, a): k is string => !!k && a.indexOf(k) === i).slice(0, 8);
  const off = discountPercent(p.price, p.compare_price);
  const split = splitVariants(variants.map((v) => v.label));
  const order = split && variants[0] && split.colors.includes(variants[0].label.split(" / ")[0]!.trim()) ? "cs" : "sc";
  const fd = p.free_delivery === 1;
  const inside = deliveryCharge(s, "inside", undefined, fd);
  const outside = deliveryCharge(s, "outside", undefined, fd);
  const kit = kitFor(p.slug);
  const Price = () => (
    <div class="sz-price">
      <b>{taka(p.price)}</b>
      {p.compare_price && p.compare_price > p.price && <del>{taka(p.compare_price)}</del>}
      {off > 0 && <span class="sz-off">{bn(off)}% ছাড়</span>}
    </div>
  );
  return (
    <div class="sz">
      {/* হিরো */}
      {/* প্রথমে শুধু পণ্যের ছবি (ক্লায়েন্টের বানানো ছবিতেই সব তথ্য), তারপর সরাসরি অর্ডার ফর্ম */}
      <section class="sz-hero sz-imgfirst">
        <h1 class="sr-only">{p.headline || p.name}</h1>
        <div class="sz-wrap">
          <div class="sz-gal">
            <div class="sz-stage">
            <div class="sz-track" data-sz-track>
              {(imgs.length ? imgs : [""]).map((k, i) => (
                <img src={imageUrl(k)} alt={p.name} width="800" height="1000" loading={i ? "lazy" : "eager"} fetchpriority={i ? undefined : "high"} />
              ))}
            </div>
            {imgs.length > 1 && <button type="button" class="sz-arrow sz-prev" data-sz-prev aria-label="আগের ছবি">‹</button>}
            {imgs.length > 1 && <button type="button" class="sz-arrow sz-next" data-sz-next aria-label="পরের ছবি">›</button>}
            </div>
            {imgs.length > 1 && (
              <>
                <div class="sz-dots">{imgs.map((_, i) => <button type="button" class={i ? "" : "on"} data-sz-dot aria-label={`ছবি ${bn(i + 1)}`}></button>)}</div>
                <div class="sz-thumbs">{imgs.map((k, i) => <button type="button" data-sz-thumb aria-label={`ছবি ${bn(i + 1)}`}><img src={imageUrl(k)} alt="" width="80" height="100" loading="lazy" /></button>)}</div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* পণ্যের নিজের তথ্য (অ্যাডমিনের বিবরণ থেকে) — ছবির নিচে অ্যাপের মতো কার্ডে */}
      {p.details_html && <DetailCards html={sanitizeHtml(p.details_html)} />}

      {/* কাছ থেকে দেখুন — অর্ডার ফর্মের ঠিক আগে */}
      <CloseUpCards items={kit.close} />

      {/* রং — গ্যালারির ছবি থেকে */}
      {split && split.colors.length > 1 && (
        <section class="sz-sec sz-soft">
          <div class="sz-wrap">
            <h2 class="sz-h2">{T.colorTitle}</h2>
            <div class="sz-colors">
              {split.colors.map((col) => <a href="#order" class="sz-color" data-sz-color={col}><i style={`background:${swatch(col)}`}></i>{col}</a>)}
            </div>
          </div>
        </section>
      )}

      {/* অর্ডার ফর্ম */}
      <section id="order" class="sz-order">
        <div class="sz-wrap sz-order-in">
          <div class="sz-order-card">
            <div class="sz-order-head">
              <h2>{T.orderTitle}</h2>
              <span class="sz-order-bar" aria-hidden="true"></span>
              <p>আগে কোনো টাকা লাগবে না — পণ্য হাতে পেয়ে টাকা দিন</p>
            </div>
            {/* এক পেজে একটাই পণ্য — অন্য প্যাকেজ এখানে নয় (প্রতিটার নিজের পেজ আর চেকআউট) */}
            <div class="sz-order-prod">
              <img src={imageUrl(p.image)} alt="" width="72" height="90" loading="lazy" />
              <div><b>{p.name}</b><Price /></div>
            </div>
            {closed ? <div class="alert alert-error">{closed}</div> : (
              <>
                {split && (
                  <div class="sz-pick" data-sz-pick data-order={order} data-dims={split.colors.length ? "2" : "1"} hidden>
                    <div class="sz-pick-row">
                      <div class="sz-pick-head">
                        <b>{split.colors.length ? "১. আপনার সাইজ বাছুন" : "আপনার সাইজ বাছুন"} <i>*</i></b>
                        <span class="sz-pick-hint" data-sz-hint>নিচ থেকে আপনার সাইজটা চাপুন <em>↓</em></span>
                      </div>
                      <div class="sz-pick-btns sz-size-btns">{split.sizes.map((x) => (
                        <button type="button" class="sz-opt sz-opt-size" data-k="size" data-v={x}>
                          <SizeIcon />
                          <b>{x}</b>
                          {sizeHint(x) && <small>{sizeHint(x)}</small>}
                        </button>
                      ))}</div>
                    </div>
                    {split.colors.length > 0 && (
                      <div class="sz-pick-row">
                        <span class="sz-pick-label">২. রং বাছুন *</span>
                        <div class="sz-pick-btns">{split.colors.map((x) => <button type="button" class="sz-opt" data-k="color" data-v={x}><i style={`background:${swatch(x)}`}></i>{x}</button>)}</div>
                      </div>
                    )}
                    <p class="sz-pick-msg" data-sz-msg aria-live="polite"></p>
                  </div>
                )}
                <OrderForm settings={s} subtotal={p.price} basePrice={p.price} productId={p.id} source="landing" form={form} variants={variants} variantStyle={cfg?.pd_variant_style} freeDelivery={p.free_delivery === 1} />
              </>
            )}
          </div>
          <aside class="sz-privacy">
            <h3><Ico n="lock" />{T.privacyTitle}</h3>
            <ul>{T.privacy.map((x) => <li><Ico n="check" />{x}</li>)}</ul>
            <div class="sz-deliv">
              <div><span>ঢাকার ভিতরে</span><b>{fd ? "ফ্রি" : taka(inside)}</b></div>
              <div><span>ঢাকার বাইরে</span><b>{fd ? "ফ্রি" : taka(outside)}</b></div>
            </div>
          </aside>
        </div>
      </section>

      {reviews ? <section class="sz-sec"><div class="sz-wrap sz-narrow">{reviews}</div></section> : null}

      {/* প্রশ্নোত্তর */}
      <Faq s={s} faqs={kit.faqs} />

      <a href="#order" class="sz-sticky">অর্ডার করুন — {taka(p.price)}</a>
      <script dangerouslySetInnerHTML={{ __html: PICKER_JS + REVEAL_JS }} />
    </div>
  );
};

/** রঙের নাম থেকে ছোট গোল দাগের রং */
function swatch(name: string): string {
  const n = name.toLowerCase();
  const map: [RegExp, string][] = [
    [/কালো|black/, "#111"], [/সাদা|white/, "#fff"], [/গোলাপি|পিংক|pink/, "#f1b5bf"], [/স্কিন|নুড|বেইজ|beige|skin|nude/, "#e8c9a3"],
    [/লাল|red/, "#c62828"], [/নীল|blue/, "#1e5bb8"], [/সবুজ|green/, "#2e7d32"], [/বেগুনি|purple/, "#7b3fa0"], [/ধূসর|গ্রে|grey|gray/, "#9e9e9e"], [/মেরুন|maroon/, "#7b1e2b"],
  ];
  return map.find(([r]) => r.test(n))?.[1] ?? "linear-gradient(135deg,#f9a8d4,#9d174d)";
}

/* ---------- ধন্যবাদ পেজ ---------- */
const WA_ICON = raw('<svg class="sz-ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1.1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.6-.3z"/></svg>');
const CALL_HOURS = { from: "সকাল ১০টা", to: "রাত ৮টা" };
const Thanks = ({ order: o, items, settings: s, images = {} }: ThanksProps) => {
  const first = (o.name || "").trim().split(/\s+/)[0] || "";
  const phone = (s.contact_phone || "").replace(/[^\d+]/g, "");
  const advance = o.pay_trx ? o.advance_amount ?? 0 : 0;
  const due = Math.max(0, o.total - advance);
  const inT = s.delivery_time_inside || "১–২ দিন";
  const outT = s.delivery_time_outside || "২–৪ দিন";
  // WhatsApp: প্রথম মেসেজে নাম আর অর্ডারের তথ্য আগে থেকে লেখা
  const waNum = enNum(s.whatsapp || s.contact_phone || "").replace(/\D/g, "").replace(/^88/, "");
  const waText = [
    "আসসালামু আলাইকুম, আমি " + (o.name || "").trim() + "।",
    "অর্ডার নং: #" + o.order_no,
    ...items.map((i) => "পণ্য: " + i.product_name + (i.variant_label ? " (সাইজ " + i.variant_label + ")" : "") + ((i.qty || 1) > 1 ? " × " + i.qty : "")),
    "মোট: " + taka(due),
    "মোবাইল: " + o.phone,
    "ঠিকানা: " + o.address,
    "অর্ডারটি কনফার্ম করে পণ্যটি পাঠিয়ে দিন।",
  ].join("\n");
  const wa = waNum.length >= 10 ? `https://wa.me/88${waNum}?text=${encodeURIComponent(waText)}` : "";
  return (
    <div class="sz sz-ty">
      <section class="sz-ty-top">
        <div class="sz-ty-check" aria-hidden="true"><Ico n="check" /></div>
        <h1>ধন্যবাদ{first ? `, ${first}` : ""}!</h1>
        <p>আপনার অর্ডারটি আমরা পেয়েছি</p>
        <span class="sz-ty-no">অর্ডার নং <b>#{o.order_no}</b></span>
      </section>

      <div class="sz-ty-wrap">
        <section class="sz-ty-call">
          <h2><span class="sz-ty-ring" aria-hidden="true"><Ico n="phone" /></span>আমরা কল করে অর্ডার কনফার্ম করব</h2>
          <p>{CALL_HOURS.from} – {CALL_HOURS.to}র মধ্যে আমাদের প্রতিনিধি <b>{o.phone}</b> নম্বরে কল করবেন। কনফার্ম হলেই পণ্যটি পাঠিয়ে দেওয়া হবে।</p>
          {(phone || wa) && (
            <div class="sz-ty-quick">
              <b>অপেক্ষা না করে এখনই কনফার্ম করতে চান?</b>
              {phone && <a href={`tel:${phone}`} class="sz-ty-btn sz-ty-tel"><Ico n="phone" />আমাদের সরাসরি কল করুন</a>}
              {wa && <a href={wa} target="_blank" rel="noopener" class="sz-ty-btn sz-ty-wa">{WA_ICON}সরাসরি WhatsApp-এ মেসেজ দিন</a>}
              {wa && <small>WhatsApp-এ আপনার নাম আর অর্ডারের তথ্য লেখা থাকবে — শুধু পাঠিয়ে দিন</small>}
            </div>
          )}
          <p class="sz-ty-small">অনুগ্রহ করে ফোনটা কাছে রাখুন। {CALL_HOURS.to}র পরে অর্ডার করলে পরদিন সকালে কল পাবেন।</p>
          {s.thanks_message && <p class="sz-ty-small">{fillThanks(s.thanks_message, o, s)}</p>}
        </section>

        <section class="sz-ty-card">
          <h2>অর্ডারের বিবরণ</h2>
          <ul class="sz-ty-items">
            {items.map((i) => {
              const img = i.product_id ? images[i.product_id] : null;
              return (
                <li>
                  <img src={imageUrl(img ?? null)} alt="" width="64" height="80" loading="lazy" />
                  <div>
                    <b>{i.product_name}</b>
                    <small>{i.variant_label ? `সাইজ: ${i.variant_label}` : ""}{(i.qty || 1) > 1 ? `${i.variant_label ? " · " : ""}পরিমাণ: ${bn(i.qty)}` : ""}</small>
                  </div>
                  <strong>{taka(i.price * (i.qty || 1))}</strong>
                </li>
              );
            })}
          </ul>
          <div class="sz-ty-sum">
            <div><span>পণ্যের দাম</span><span>{taka(o.subtotal)}</span></div>
            <div><span>ডেলিভারি চার্জ ({AREA_LABEL[o.area]})</span><span>{taka(o.delivery_charge)}</span></div>
            {o.discount > 0 && <div><span>{o.coupon_code ? `কুপন ছাড় (${o.coupon_code})` : "ছাড়"}</span><span>-{taka(o.discount)}</span></div>}
            {advance > 0 && <div><span>অগ্রিম পাঠিয়েছেন</span><span>-{taka(advance)}</span></div>}
            <div class="sz-ty-total"><span>{advance > 0 ? "বাকি" : "মোট"}</span><span>{taka(due)}</span></div>
          </div>
          <p class="sz-ty-cod"><Ico n="cash" />পণ্য হাতে পেয়ে টাকা দেবেন — আগে কিছু দিতে হবে না</p>
          <div class="sz-ty-who">
            <div><Ico n="user" /><span>{o.name}</span></div>
            <div><Ico n="phone" /><span>{o.phone}</span></div>
            <div><Ico n="pin" /><span>{o.address}</span></div>
          </div>
        </section>

        <section class="sz-ty-card">
          <h2>এরপর যা হবে</h2>
          <ol class="sz-ty-steps">
            <li class="done"><i><Ico n="check" /></i><div><b>অর্ডার পেয়েছি</b><span>আপনার অর্ডারটি আমাদের কাছে জমা হয়েছে।</span></div></li>
            <li><i>২</i><div><b>কল করে অর্ডার কনফার্ম</b><span>সাইজ আর ঠিকানা একবার মিলিয়ে নেব।</span></div></li>
            <li><i>৩</i><div><b>পণ্য পাঠানো</b><span>গোপন প্যাকেটে কুরিয়ারে পাঠাব — ঢাকার ভিতরে {inT}, বাইরে {outT}।</span></div></li>
            <li><i>৪</i><div><b>হাতে পেয়ে টাকা</b><span>পণ্য দেখে ডেলিভারিম্যানকে টাকা দেবেন।</span></div></li>
          </ol>
        </section>

        <div class="sz-ty-end">
          {phone && <a href={`tel:${phone}`} class="sz-btn sz-btn-lg"><Ico n="phone" />কোনো প্রশ্ন? কল করুন</a>}
          {phone && <small>{s.contact_phone}</small>}
          <a href="/" class="sz-ty-home">হোম পেজে ফিরে যান</a>
        </div>
      </div>
    </div>
  );
};

const views: CustomThemeViews = { Header, Footer, Home, Landing, Thanks };
export default views;
