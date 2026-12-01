/**
 * কাস্টম ওয়েবসাইট ডেভেলপমেন্ট সার্ভিস: /services (সব সার্ভিস) আর /services/<slug> (প্রতিটার আলাদা পেজ)।
 * দাম, প্যাকেজ, ডেলিভারির সময় আর লেখা সব এই ফাইলের SERVICES তালিকায় — এখান থেকে বদলালেই পেজ বদলায়।
 */
import { bn } from "../shop/lib/format";
import { Icon, type IconName } from "../shop/views/icons";
import { PLATFORM_NAME } from "./views";

export type ServicePackage = { name: string; price: number; days: string; for: string; items: string[]; pop?: boolean };
export type Service = {
  slug: string;
  name: string;
  short: string;          // ছোট নাম (চিপ/মেনু)
  icon: IconName;
  color: string;          // হিরো আর আইকনের রং
  mock: "shop" | "doctor" | "local" | "portfolio" | "news";
  card: string;
  title: string;          // <title> (SEO)
  description: string;    // meta description (SEO)
  h1: string;
  h1em: string;           // H1-এর রঙিন অংশ
  sub: string;
  forWho: [IconName, string][];
  pains: string[];        // ওয়েবসাইট না থাকলে যা হয়
  gains: string[];        // আমাদের ওয়েবসাইট থাকলে যা হবে
  features: [IconName, string, string][];
  pages: string[];        // সাইটে যে পেজগুলো থাকবে
  packages: ServicePackage[];
  addons: string[];
  needs: string[];        // আপনার কাছ থেকে যা লাগবে
  faq: [string, string][];
  demo?: { href: string; label: string };
};

export const SERVICES: Service[] = [
  {
    slug: "ecommerce-website",
    name: "কাস্টম ই-কমার্স ওয়েবসাইট",
    short: "ই-কমার্স",
    icon: "shopping-cart",
    color: "#ea580c",
    mock: "shop",
    card: "নিজের ব্র্যান্ডের অনলাইন শপ — পেমেন্ট, কুরিয়ার, ফেক অর্ডার আটকানো আর Pixel সব সেটআপ করা।",
    title: "কাস্টম ই-কমার্স ওয়েবসাইট ডেভেলপমেন্ট বাংলাদেশ — bKash, কুরিয়ার, Pixel",
    description: "নিজের ব্র্যান্ডের কাস্টম ই-কমার্স ওয়েবসাইট — bKash/Nagad পেমেন্ট, Steadfast/Pathao/RedX কুরিয়ার, ফেক অর্ডার আটকানো, Pixel + CAPI, SEO। ৭ দিনে লাইভ, ১ বছর হোস্টিং ফ্রি।",
    h1: "অর্ডার আসবে ওয়েবসাইটে,",
    h1em: "ইনবক্সে নয়",
    sub: "আপনার ব্র্যান্ডের নিজস্ব অনলাইন শপ — ডিজাইন, পণ্য আপলোড, bKash পেমেন্ট, কুরিয়ার আর ফেসবুক বিজ্ঞাপনের ট্র্যাকিং সব আমরা সেটআপ করে দেব। আপনি শুধু অর্ডার সামলাবেন।",
    forWho: [["megaphone", "ফেসবুক পেজ থেকে বড় হতে চাওয়া সেলার"], ["store", "শোরুম ও হোলসেলার যারা অনলাইনে যাবেন"], ["star", "নিজের ব্র্যান্ড দাঁড় করাতে চাওয়া উদ্যোক্তা"], ["boxes", "একাধিক পণ্যের লাইন আছে এমন ব্যবসা"]],
    pains: ["প্রতিটা কাস্টমারকে ইনবক্সে দাম, সাইজ আর ঠিকানা আলাদা করে জিজ্ঞেস করতে হয়", "ফেক অর্ডারে পার্সেল ফেরত আসে, কুরিয়ার চার্জ গচ্চা যায়", "বিজ্ঞাপনে কোন টাকা থেকে বিক্রি হলো বোঝা যায় না", "পেজ বন্ধ বা হ্যাক হলে পুরো ব্যবসা আটকে যায়"],
    gains: ["কাস্টমার নিজেই পণ্য দেখে অর্ডার করবে — দিনে-রাতে ২৪ ঘণ্টা", "সন্দেহজনক অর্ডার আগেই আলাদা — ফেরত পার্সেল কমবে", "Pixel + CAPI দিয়ে প্রতিটা বিক্রি ট্র্যাক — বিজ্ঞাপনের খরচ কমবে", "নিজের ডোমেইন, নিজের কাস্টমার লিস্ট — ব্যবসা থাকবে আপনার হাতে"],
    features: [
      ["palette", "ব্র্যান্ড অনুযায়ী ডিজাইন", "আপনার লোগো, রং আর পণ্যের ধরন দেখে ডিজাইন — দেখতে বড় ব্র্যান্ডের সাইটের মতো।"],
      ["wallet", "bKash, Nagad ও ক্যাশ অন ডেলিভারি", "কাস্টমার যেভাবে টাকা দিতে চায় — অগ্রিম ডেলিভারি চার্জও নেওয়া যায়।"],
      ["truck", "কুরিয়ার এক ক্লিকে", "Steadfast, Pathao, RedX — অর্ডার থেকে সরাসরি পার্সেল বুকিং আর ট্র্যাকিং।"],
      ["shield-alert", "ফেক অর্ডার আটকানো", "কাস্টমারের আগের ডেলিভারি রেকর্ড দেখে সন্দেহজনক অর্ডার আলাদা করে।"],
      ["chart-line", "Pixel + Conversions API", "ফেসবুক বিজ্ঞাপনের প্রতিটা বিক্রি ঠিকমতো ট্র্যাক — iOS-এও।"],
      ["layout-template", "ল্যান্ডিং পেজ", "এক পণ্যের বিজ্ঞাপনের জন্য আলাদা ল্যান্ডিং পেজ, অর্ডার ফর্ম একই পেজে।"],
      ["search", "SEO ও দ্রুত লোড", "Google-এ খুঁজে পাওয়ার মতো পণ্যের পেজ, Cloudflare-এ দ্রুত লোড।"],
      ["layout-dashboard", "বাংলায় অ্যাডমিন প্যানেল", "অর্ডার, স্টক, রিপোর্ট, ইনভয়েস, কুপন — মোবাইল থেকেও চালানো যায়।"],
    ],
    pages: ["হোমপেজ", "ক্যাটাগরি", "পণ্যের পেজ", "কার্ট ও চেকআউট", "অর্ডার ট্র্যাকিং", "ল্যান্ডিং পেজ", "আমাদের সম্পর্কে", "যোগাযোগ", "রিটার্ন ও প্রাইভেসি নীতি"],
    packages: [
      { name: "স্টার্টার", price: 20000, days: "৭ দিন", for: "নতুন অনলাইন ব্যবসা", items: ["রেডি থিম আপনার ব্র্যান্ডে সাজানো", "৫০টা পণ্য আপলোড", "bKash/Nagad ও কুরিয়ার সেটআপ", "Pixel সেটআপ", "১ বছর হোস্টিং ও SSL ফ্রি", "৩ মাস সাপোর্ট"] },
      { name: "বিজনেস", price: 35000, days: "১৫ দিন", for: "চলমান ফেসবুক ব্যবসা", pop: true, items: ["কাস্টম হোমপেজ ডিজাইন", "২০০টা পণ্য আপলোড", "৩টা ল্যান্ডিং পেজ", "Pixel + Conversions API", "ফেক অর্ডার আটকানো", "অন-পেজ SEO", "১ বছর হোস্টিং ও SSL ফ্রি", "৬ মাস সাপোর্ট"] },
      { name: "ব্র্যান্ড", price: 60000, days: "৩০ দিন", for: "বড় ব্র্যান্ড ও শোরুম", items: ["পুরো কাস্টম ডিজাইন", "যত খুশি পণ্য আপলোড", "১০টা ল্যান্ডিং পেজ", "স্টাফ অ্যাকাউন্ট ও রিপোর্ট", "SEO ও স্পিড অপটিমাইজেশন", "১ বছর হোস্টিং ও SSL ফ্রি", "১২ মাস সাপোর্ট"] },
    ],
    addons: ["লোগো ও ব্যানার ডিজাইন", "পণ্যের ছবি এডিট", "অতিরিক্ত ল্যান্ডিং পেজ", "ফেসবুক পেজ ও শপ সেটআপ", "Google Merchant ও Analytics", "প্রতি মাসে পণ্য আপলোড"],
    needs: ["লোগো (না থাকলে বানিয়ে দেব)", "পণ্যের ছবি, দাম আর বিবরণ", "bKash/Nagad মার্চেন্ট অ্যাকাউন্ট (থাকলে)", "কুরিয়ার অ্যাকাউন্ট (থাকলে)", "পছন্দের ২–৩টা ওয়েবসাইটের লিংক"],
    faq: [
      ["ওয়েবসাইট বানাতে কত দিন লাগে?", "স্টার্টার প্যাকেজ সাধারণত ৭ দিনে, বিজনেস ১৫ দিনে, ব্র্যান্ড ৩০ দিনে লাইভ হয় — পণ্যের ছবি আর তথ্য কত তাড়াতাড়ি পাই তার উপর নির্ভর করে।"],
      ["পরে নিজে পণ্য যোগ করতে পারব?", "হ্যাঁ। বাংলায় সহজ অ্যাডমিন প্যানেল থাকবে — মোবাইল থেকেই পণ্য, দাম আর স্টক বদলাতে পারবেন। আমরা চালানো শিখিয়ে দেব।"],
      ["ডোমেইন কে কিনবে?", "আপনার নামে ডোমেইন কিনে দিতে পারি, অথবা আপনার আগের ডোমেইন যুক্ত করে দেব। ডোমেইন সবসময় আপনার নামে থাকবে।"],
      ["এক বছর পর খরচ কত?", "প্রথম বছর হোস্টিং ফ্রি। এরপর বছরে হোস্টিং আর মেইনটেন্যান্স ফি — কত হবে প্যাকেজ নেওয়ার সময়ই লিখিতভাবে জানিয়ে দেব।"],
      ["অর্ডার প্রতি কোনো কমিশন আছে?", "না। যত অর্ডারই আসুক, আমরা কোনো কমিশন নিই না।"],
      ["ফেসবুক পেজ আর ওয়েবসাইট একসাথে চালানো যাবে?", "অবশ্যই। বিজ্ঞাপন থেকে কাস্টমার ওয়েবসাইটে আসবে, Pixel দিয়ে ট্র্যাক হবে, আর ইনবক্সের অর্ডারও প্যানেলে তুলে রাখা যাবে।"],
    ],
    demo: { href: "/#ready", label: "চালু ডেমো দোকানগুলো দেখুন" },
  },
  {
    slug: "doctor-website",
    name: "ডাক্তার ও ক্লিনিক ওয়েবসাইট",
    short: "ডাক্তার ও ক্লিনিক",
    icon: "clock",
    color: "#0284c7",
    mock: "doctor",
    card: "অনলাইনে সিরিয়াল, চেম্বারের সময়, ডাক্তারের প্রোফাইল আর Google-এ খুঁজে পাওয়া।",
    title: "ডাক্তার ও ক্লিনিকের ওয়েবসাইট — অনলাইন সিরিয়াল বুকিং | ডাক্তারের প্রোফাইল",
    description: "ডাক্তার, চেম্বার, ক্লিনিক ও ডায়াগনস্টিক সেন্টারের ওয়েবসাইট — অনলাইন সিরিয়াল বুকিং, চেম্বারের সময়, ডাক্তারের প্রোফাইল, WhatsApp আর Google ম্যাপ। ৫ দিনে লাইভ, ১ বছর হোস্টিং ফ্রি।",
    h1: "রোগীরা Google-এ খুঁজে পাবে,",
    h1em: "অনলাইনে সিরিয়াল দেবে",
    sub: "ডাক্তারের প্রোফাইল, চেম্বারের সময়, অনলাইন সিরিয়াল আর লোকেশন — এক জায়গায়। ফোনে বারবার একই প্রশ্নের উত্তর দিতে হবে না, সহকারীর কাজও কমবে।",
    forWho: [["user", "বিশেষজ্ঞ ডাক্তার ও প্রাইভেট চেম্বার"], ["life-buoy", "ক্লিনিক, নার্সিং হোম ও হাসপাতাল"], ["search", "ডায়াগনস্টিক সেন্টার"], ["sparkles", "ডেন্টাল, ফিজিওথেরাপি ও স্কিন ক্লিনিক"]],
    pains: ["রোগীরা বারবার ফোন করে জানতে চায় — ডাক্তার কবে, কখন বসেন", "সিরিয়াল খাতায় লেখা — ভুল আর ভিড় সামলানো কঠিন", "\"এলাকা + বিশেষজ্ঞ ডাক্তার\" খুঁজলে অন্যদের নাম আসে, আপনার না", "শুধু ফেসবুক পেজ — নতুন রোগীর আস্থা কম"],
    gains: ["চেম্বারের সময় আর ফি সাইটেই — ফোন কমবে", "রোগী নিজেই অনলাইনে সিরিয়াল নেবে, আপনার প্যানেলে জমা হবে", "লোকাল SEO আর Google ম্যাপে এলাকার রোগী আপনাকে খুঁজে পাবে", "ডিগ্রি, অভিজ্ঞতা আর ছবিসহ প্রোফাইল — রোগীর আস্থা বাড়বে"],
    features: [
      ["notebook-pen", "অনলাইন সিরিয়াল বুকিং", "রোগী নাম, মোবাইল আর তারিখ দিয়ে সিরিয়াল নেবে — আপনার প্যানেলে আসবে।"],
      ["user", "ডাক্তারের প্রোফাইল", "ডিগ্রি, অভিজ্ঞতা, বিশেষজ্ঞতা আর ছবি — রোগীর আস্থা বাড়ে।"],
      ["clock", "চেম্বারের সময়সূচি", "কোন দিন কোন চেম্বারে কখন বসেন — নিজেই আপডেট করা যায়।"],
      ["file-text", "সেবা, টেস্ট ও ফি", "ক্লিনিকের সেবা, টেস্টের তালিকা আর ফি — রোগী আগেই জেনে আসবে।"],
      ["message-circle", "WhatsApp ও কল বাটন", "এক চাপে কল বা WhatsApp — মোবাইলে সবচেয়ে কাজের।"],
      ["map-pin", "Google ম্যাপ ও লোকাল SEO", "এলাকার নাম দিয়ে খুঁজলে Google-এ আপনার চেম্বার।"],
      ["book-open", "স্বাস্থ্য বিষয়ক ব্লগ", "রোগ ও চিকিৎসা নিয়ে লেখা — Google থেকে নতুন রোগী আসে।"],
      ["zap", "দ্রুত ও মোবাইল-বান্ধব", "গ্রামের ধীর নেটেও দ্রুত খোলে।"],
    ],
    pages: ["হোমপেজ", "ডাক্তারের প্রোফাইল", "চেম্বার ও সময়সূচি", "সিরিয়াল বুকিং", "সেবা ও টেস্ট", "ফটো গ্যালারি", "স্বাস্থ্য ব্লগ", "যোগাযোগ ও ম্যাপ"],
    packages: [
      { name: "চেম্বার", price: 10000, days: "৫ দিন", for: "একজন ডাক্তার", items: ["ডাক্তারের প্রোফাইল পেজ", "চেম্বারের সময় ও লোকেশন", "সিরিয়ালের অনুরোধ ফর্ম", "কল ও WhatsApp বাটন", "১ বছর হোস্টিং ও SSL ফ্রি", "৩ মাস সাপোর্ট"] },
      { name: "ক্লিনিক", price: 18000, days: "১০ দিন", for: "ক্লিনিক ও ডায়াগনস্টিক", pop: true, items: ["১৫ জন পর্যন্ত ডাক্তারের প্রোফাইল", "অনলাইন সিরিয়াল বুকিং প্যানেল", "সেবা ও টেস্টের তালিকা", "লোকাল SEO ও Google ম্যাপ", "Google Business প্রোফাইল সংযোগ", "১ বছর হোস্টিং ও SSL ফ্রি", "৬ মাস সাপোর্ট"] },
      { name: "হাসপাতাল", price: 30000, days: "২০ দিন", for: "হাসপাতাল ও বড় প্রতিষ্ঠান", items: ["যত খুশি ডাক্তার ও বিভাগ", "সিরিয়াল বুকিং + SMS", "ব্লগ ও খবর", "স্টাফ অ্যাকাউন্ট", "SEO ও স্পিড অপটিমাইজেশন", "১ বছর হোস্টিং ও SSL ফ্রি", "১২ মাস সাপোর্ট"] },
    ],
    addons: ["সিরিয়াল কনফার্মেশন SMS", "লোগো ও ভিজিটিং কার্ড ডিজাইন", "ডাক্তার ডিরেক্টরিতে প্রোফাইল জমা", "ফেসবুক পেজ সেটআপ", "মাসিক স্বাস্থ্য ব্লগ লেখা"],
    needs: ["ডাক্তারের ছবি ও ডিগ্রির তালিকা", "চেম্বারের ঠিকানা, সময় ও ফি", "সেবা বা টেস্টের তালিকা (ক্লিনিক হলে)", "যোগাযোগের নম্বর ও WhatsApp"],
    faq: [
      ["রোগী সিরিয়াল দিলে আমি কীভাবে জানব?", "আপনার অ্যাডমিন প্যানেলে সাথে সাথে দেখাবে; চাইলে SMS বা WhatsApp-এও জানানো যায়।"],
      ["ডাক্তারের সময় বদলালে কী করব?", "প্যানেল থেকে নিজেই সময়সূচি বদলাতে পারবেন, অথবা আমাদের জানালে আমরা করে দেব।"],
      ["Google-এ কত দিনে দেখা যাবে?", "সাধারণত কয়েক সপ্তাহের মধ্যে Google সাইট খুঁজে পায়। Google Business প্রোফাইলের সাথে যুক্ত করলে এলাকার সার্চে দ্রুত আসে।"],
      ["রোগীর তথ্য কি নিরাপদ?", "হ্যাঁ। সাইট HTTPS-এ চলে আর সিরিয়ালের তথ্য শুধু আপনার প্যানেলে থাকে।"],
      ["একাধিক চেম্বার দেখানো যাবে?", "হ্যাঁ, প্রতিটা চেম্বারের ঠিকানা, দিন আর সময় আলাদা করে দেখানো যায়।"],
    ],
  },
  {
    slug: "local-business-website",
    name: "লোকাল বিজনেস ওয়েবসাইট",
    short: "লোকাল বিজনেস",
    icon: "map-pin",
    color: "#16a34a",
    mock: "local",
    card: "রেস্টুরেন্ট, পার্লার, কোচিং, শোরুম — এলাকার কাস্টমার যেন Google-এ আপনাকে খুঁজে পায়।",
    title: "লোকাল বিজনেস ওয়েবসাইট — রেস্টুরেন্ট, পার্লার, কোচিং, শোরুমের ওয়েবসাইট",
    description: "রেস্টুরেন্ট, পার্লার, জিম, কোচিং সেন্টার, শোরুম ও সার্ভিস ব্যবসার ওয়েবসাইট — সেবার তালিকা, গ্যালারি, Google ম্যাপ, কল/WhatsApp আর লোকাল SEO। ৪ দিনে লাইভ, ১ বছর হোস্টিং ফ্রি।",
    h1: "এলাকার কাস্টমার খুঁজলে",
    h1em: "আপনাকেই পাবে",
    sub: "আপনার সেবা, দাম, ছবি, লোকেশন আর যোগাযোগ — সুন্দর করে এক সাইটে। ফেসবুক পেজের বাইরে ব্যবসার নিজের ঠিকানা, যা Google-এ আসে।",
    forWho: [["receipt", "রেস্টুরেন্ট, ক্যাফে ও ক্যাটারিং"], ["sparkles", "বিউটি পার্লার, সেলুন ও জিম"], ["book-open", "কোচিং সেন্টার ও ট্রেনিং ইনস্টিটিউট"], ["store", "শোরুম, ট্রাভেল এজেন্সি ও সার্ভিস ব্যবসা"]],
    pains: ["Google-এ ব্যবসার নাম খুঁজলে কিছুই আসে না", "কাস্টমার ঠিকানা আর খোলার সময় জানতে ফোন করে", "ফেসবুকের পুরনো পোস্টে দাম আর অফার হারিয়ে যায়", "প্রতিযোগীর ওয়েবসাইট আছে, তাই তারা বেশি বিশ্বাসযোগ্য দেখায়"],
    gains: ["\"এলাকা + ব্যবসার ধরন\" খুঁজলে Google-এ আপনার সাইট", "ঠিকানা, ম্যাপ, সময় আর নম্বর এক জায়গায়", "সেবা, দাম আর অফার সবসময় হালনাগাদ", "পেশাদার ছাপ — কাস্টমার নিশ্চিন্তে আসবে"],
    features: [
      ["receipt", "সেবা ও দামের তালিকা", "মেনু, সার্ভিস প্যাকেজ বা কোর্সের তালিকা — দামসহ।"],
      ["image", "ছবির গ্যালারি", "দোকান, কাজ বা খাবারের ছবি — কাস্টমারের আস্থা বাড়ায়।"],
      ["notebook-pen", "বুকিং/অর্ডার ফর্ম", "টেবিল বুকিং, অ্যাপয়েন্টমেন্ট বা ভর্তির ফর্ম।"],
      ["map-pin", "Google ম্যাপ ও লোকেশন", "এক চাপে দিকনির্দেশনা — কাস্টমার পথ হারাবে না।"],
      ["phone", "কল ও WhatsApp বাটন", "মোবাইল থেকে এক চাপে যোগাযোগ।"],
      ["search", "লোকাল SEO", "Google Business প্রোফাইলের সাথে যুক্ত — এলাকার সার্চে আসবে।"],
      ["gift", "অফার ও রিভিউ", "চলমান অফার আর আসল কাস্টমারের রিভিউ দেখানোর জায়গা।"],
      ["pencil", "নিজেই আপডেট", "দাম, ছবি বা অফার নিজেই বদলাতে পারবেন।"],
    ],
    pages: ["হোমপেজ", "সেবা / মেনু", "দাম ও প্যাকেজ", "গ্যালারি", "বুকিং", "অফার", "আমাদের সম্পর্কে", "যোগাযোগ ও ম্যাপ"],
    packages: [
      { name: "বেসিক", price: 8000, days: "৪ দিন", for: "ছোট দোকান ও সার্ভিস", items: ["৫ পেজের ওয়েবসাইট", "সেবার তালিকা ও গ্যালারি", "ম্যাপ, কল ও WhatsApp", "১ বছর হোস্টিং ও SSL ফ্রি", "৩ মাস সাপোর্ট"] },
      { name: "স্ট্যান্ডার্ড", price: 12000, days: "৭ দিন", for: "বেড়ে ওঠা ব্যবসা", pop: true, items: ["১০ পেজ পর্যন্ত", "বুকিং/অর্ডার ফর্ম", "লোকাল SEO ও Google Business সংযোগ", "অফার ও রিভিউ সেকশন", "১ বছর হোস্টিং ও SSL ফ্রি", "৬ মাস সাপোর্ট"] },
      { name: "প্রিমিয়াম", price: 18000, days: "১৫ দিন", for: "একাধিক শাখার ব্যবসা", items: ["কাস্টম ডিজাইন", "একাধিক শাখা ও লোকেশন", "ব্লগ ও খবর", "SEO ও স্পিড অপটিমাইজেশন", "১ বছর হোস্টিং ও SSL ফ্রি", "১২ মাস সাপোর্ট"] },
    ],
    addons: ["লোগো ডিজাইন", "Google Business প্রোফাইল তৈরি", "ফেসবুক পেজ সেটআপ", "অনলাইন মেনু QR কোড", "অতিরিক্ত পেজ"],
    needs: ["ব্যবসার নাম, লোগো ও ঠিকানা", "সেবা বা মেনুর তালিকা, দামসহ", "দোকান বা কাজের কিছু ছবি", "খোলার সময় ও যোগাযোগের নম্বর"],
    faq: [
      ["ফেসবুক পেজ থাকলে ওয়েবসাইট কেন লাগবে?", "Google-এ খোঁজা কাস্টমার ফেসবুক পেজ খুব কম পায়। নিজের ওয়েবসাইট থাকলে সার্চে আসেন, আর ব্যবসা বেশি বিশ্বাসযোগ্য দেখায়।"],
      ["কত দিনে সাইট রেডি হবে?", "বেসিক প্যাকেজ সাধারণত ৪ দিনে, স্ট্যান্ডার্ড ৭ দিনে, প্রিমিয়াম ১৫ দিনে — ছবি আর তথ্য পাওয়ার পর।"],
      ["লেখা আর ছবি কে দেবে?", "আপনার ব্যবসার তথ্য আর ছবি আপনি দেবেন; লেখা সাজানো আর SEO অনুযায়ী লেখার কাজ আমরা করব।"],
      ["পরে পেজ বাড়ানো যাবে?", "হ্যাঁ, যেকোনো সময় নতুন পেজ বা সেকশন যোগ করা যায়।"],
    ],
  },
  {
    slug: "portfolio-website",
    name: "পোর্টফোলিও ওয়েবসাইট",
    short: "পোর্টফোলিও",
    icon: "image",
    color: "#7c3aed",
    mock: "portfolio",
    card: "ফ্রিল্যান্সার, ফটোগ্রাফার, ডিজাইনার — নিজের কাজ দেখানোর পেশাদার সাইট।",
    title: "পোর্টফোলিও ওয়েবসাইট — ফ্রিল্যান্সার, ফটোগ্রাফার, ডিজাইনারের পার্সোনাল সাইট",
    description: "ফ্রিল্যান্সার, ফটোগ্রাফার, ডিজাইনার, ডেভেলপার ও পেশাজীবীদের পার্সোনাল পোর্টফোলিও ওয়েবসাইট — কাজের গ্যালারি, সিভি, রিভিউ আর যোগাযোগ ফর্ম। নিজের নামে ডোমেইনে, ৩ দিনে লাইভ।",
    h1: "এক লিংকেই বোঝাবে",
    h1em: "আপনি কতটা দক্ষ",
    sub: "কাজের নমুনা, অভিজ্ঞতা, ক্লায়েন্টের রিভিউ আর যোগাযোগ — নিজের নামের ডোমেইনে, ঝকঝকে ডিজাইনে। ক্লায়েন্টকে PDF নয়, লিংক পাঠান।",
    forWho: [["globe", "ফ্রিল্যান্সার (Fiverr, Upwork, লোকাল ক্লায়েন্ট)"], ["image", "ফটোগ্রাফার, ভিডিওগ্রাফার ও ডিজাইনার"], ["sliders-horizontal", "ডেভেলপার, লেখক ও কনটেন্ট ক্রিয়েটর"], ["users", "শিক্ষক, আইনজীবী, কনসালট্যান্ট ও পেশাজীবী"]],
    pains: ["কাজের নমুনা ছড়িয়ে আছে Drive, Behance আর ফেসবুকে", "ক্লায়েন্টকে প্রতিবার আলাদা করে ফাইল পাঠাতে হয়", "নিজের নাম Google-এ খুঁজলে অন্য কেউ আসে", "মার্কেটপ্লেসের বাইরে সরাসরি ক্লায়েন্ট আসে না"],
    gains: ["সব কাজ এক লিংকে, ক্যাটাগরি অনুযায়ী সাজানো", "yourname.com — প্রথম দেখাতেই পেশাদার ছাপ", "নিজের নাম খুঁজলে Google-এ আপনার সাইট আগে", "যোগাযোগ ফর্ম থেকে সরাসরি ক্লায়েন্টের মেসেজ"],
    features: [
      ["image", "কাজের গ্যালারি", "প্রজেক্ট, ছবি বা ভিডিও — ক্যাটাগরি অনুযায়ী সাজানো।"],
      ["file-text", "অনলাইন সিভি", "দক্ষতা, অভিজ্ঞতা আর শিক্ষা — ডাউনলোডযোগ্য PDF-সহ।"],
      ["star", "ক্লায়েন্ট রিভিউ", "আসল ক্লায়েন্টদের মতামত দেখানোর জায়গা।"],
      ["tag", "সার্ভিস ও দাম", "আপনি কী কী কাজ করেন আর শুরু কত থেকে।"],
      ["mail", "যোগাযোগ ফর্ম", "ক্লায়েন্ট সরাসরি মেসেজ পাঠাবে — ইমেইলে আসবে।"],
      ["globe", "নিজের নামে ডোমেইন", "yourname.com — পেশাদার ইমেইলও যুক্ত করা যায়।"],
      ["search", "ব্যক্তিগত SEO", "আপনার নাম Google-এ খুঁজলে নিজের সাইট আগে আসবে।"],
      ["sparkles", "অ্যানিমেশন ও ঝকঝকে ডিজাইন", "মোবাইলে দ্রুত, দেখতে আধুনিক।"],
    ],
    pages: ["হোম / পরিচিতি", "কাজের নমুনা", "প্রজেক্টের বিস্তারিত", "সার্ভিস", "সিভি", "রিভিউ", "ব্লগ", "যোগাযোগ"],
    packages: [
      { name: "ওয়ান-পেজ", price: 5000, days: "৩ দিন", for: "শুরু করছেন যারা", items: ["এক পেজের পোর্টফোলিও", "কাজের গ্যালারি (২০টা)", "যোগাযোগ ফর্ম", "১ বছর হোস্টিং ও SSL ফ্রি", "১ মাস সাপোর্ট"] },
      { name: "প্রফেশনাল", price: 8000, days: "৫ দিন", for: "অভিজ্ঞ ফ্রিল্যান্সার", pop: true, items: ["৫ পেজ পর্যন্ত", "যত খুশি প্রজেক্ট", "অনলাইন সিভি ও রিভিউ", "ব্যক্তিগত SEO", "১ বছর হোস্টিং ও SSL ফ্রি", "৩ মাস সাপোর্ট"] },
      { name: "এজেন্সি", price: 12000, days: "১০ দিন", for: "ছোট টিম ও স্টুডিও", items: ["কাস্টম ডিজাইন", "টিম মেম্বারদের প্রোফাইল", "ব্লগ", "SEO ও স্পিড অপটিমাইজেশন", "১ বছর হোস্টিং ও SSL ফ্রি", "৬ মাস সাপোর্ট"] },
    ],
    addons: ["পেশাদার ইমেইল (you@yourname.com)", "পার্সোনাল লোগো", "সিভি ডিজাইন", "ইংরেজি ও বাংলা দুই ভাষা", "অতিরিক্ত পেজ"],
    needs: ["আপনার ছবি ও ছোট পরিচিতি", "কাজের নমুনা (ছবি, লিংক বা ভিডিও)", "সিভি বা অভিজ্ঞতার তালিকা", "ক্লায়েন্ট রিভিউ (থাকলে)"],
    faq: [
      ["পোর্টফোলিও সাইটে কী কী লাগবে?", "আপনার ছবি, কাজের নমুনা, ছোট পরিচিতি আর যোগাযোগের তথ্য — বাকিটা আমরা সাজিয়ে দেব।"],
      ["কত দিনে রেডি হবে?", "ওয়ান-পেজ সাধারণত ৩ দিনে, প্রফেশনাল ৫ দিনে, এজেন্সি ১০ দিনে।"],
      ["নতুন কাজ নিজে যোগ করতে পারব?", "হ্যাঁ, সহজ প্যানেল থেকে নতুন প্রজেক্ট আর ছবি যোগ করা যায়।"],
      ["ইংরেজিতে সাইট হবে?", "হ্যাঁ — ইংরেজি, বাংলা বা দুই ভাষাতেই বানানো যায়।"],
    ],
  },
  {
    slug: "news-portal-website",
    name: "নিউজপেপার / নিউজ পোর্টাল",
    short: "নিউজ পোর্টাল",
    icon: "file-text",
    color: "#dc2626",
    mock: "news",
    card: "অনলাইন পত্রিকা ও নিউজ পোর্টাল — ক্যাটাগরি, ব্রেকিং নিউজ, রিপোর্টার প্যানেল আর বিজ্ঞাপনের জায়গা।",
    title: "নিউজ পোর্টাল ও অনলাইন নিউজপেপার ওয়েবসাইট — ব্রেকিং নিউজ, রিপোর্টার প্যানেল, AdSense",
    description: "অনলাইন নিউজপেপার ও নিউজ পোর্টাল ওয়েবসাইট — ক্যাটাগরি, ব্রেকিং নিউজ, রিপোর্টার ও এডিটর প্যানেল, AdSense ও বিজ্ঞাপনের জায়গা, Google News উপযোগী SEO আর ভাইরাল খবরেও দ্রুত।",
    h1: "ভাইরাল খবরেও আটকাবে না —",
    h1em: "দ্রুত নিউজ পোর্টাল",
    sub: "রিপোর্টার খবর লিখবে, এডিটর অনুমোদন দেবে, পাঠক সাথে সাথে পড়বে। Cloudflare-এ চলে, তাই হাজারো পাঠক একসাথে এলেও সাইট চলবে — আর বিজ্ঞাপন থেকে আয় শুরু।",
    forWho: [["globe", "জাতীয় অনলাইন পত্রিকা"], ["map-pin", "জেলা ও উপজেলা ভিত্তিক নিউজ পোর্টাল"], ["file-text", "ছাপা পত্রিকার অনলাইন সংস্করণ"], ["trending-up", "খেলা, প্রযুক্তি, বিনোদন বা অর্থনীতির পোর্টাল"]],
    pains: ["বড় খবরের সময় ভিড়ে সাইট বসে যায় — পাঠক আর বিজ্ঞাপন দুটোই হারায়", "সাইট ধীর বলে Google News আর Discover-এ আসে না", "রিপোর্টারদের খবর ইমেইল-মেসেঞ্জারে আসে, প্রকাশে দেরি", "বারবার হ্যাক আর ম্যালওয়্যারের ঝামেলা"],
    gains: ["Cloudflare-এর নেটওয়ার্কে — ভিড়েও দ্রুত", "Google News উপযোগী স্ট্রাকচার, দ্রুত ইনডেক্স", "রিপোর্টার লিখবে, এডিটর এক ক্লিকে প্রকাশ করবে", "নিরাপদ প্ল্যাটফর্ম আর নিয়মিত ব্যাকআপ"],
    features: [
      ["folder", "ক্যাটাগরি ও ট্যাগ", "জাতীয়, রাজনীতি, খেলা, বিনোদন, জেলার খবর — যত খুশি ক্যাটাগরি।"],
      ["bell", "ব্রেকিং নিউজ ও লিড নিউজ", "স্ক্রলিং ব্রেকিং বার, প্রধান খবর আর সর্বশেষ খবর।"],
      ["users", "রিপোর্টার ও এডিটর প্যানেল", "রিপোর্টার লিখবে, এডিটর অনুমোদন দিয়ে প্রকাশ করবে।"],
      ["wallet", "বিজ্ঞাপনের জায়গা", "AdSense আর সরাসরি বিজ্ঞাপনের ব্যানার — আয়ের ব্যবস্থা।"],
      ["search", "Google News উপযোগী SEO", "NewsArticle স্ট্রাকচার্ড ডাটা, নিউজ সাইটম্যাপ আর দ্রুত ইনডেক্স।"],
      ["zap", "ভিড়েও দ্রুত", "ভাইরাল খবরে হাজারো পাঠক একসাথে এলেও সাইট চলে।"],
      ["image", "ছবি ও ভিডিও খবর", "ফটো গ্যালারি আর YouTube ভিডিও খবর।"],
      ["send", "সোশ্যাল শেয়ার", "ফেসবুকে শেয়ার করলে সুন্দর ছবি আর শিরোনাম দেখায়।"],
    ],
    pages: ["হোমপেজ", "ক্যাটাগরি পেজ", "খবরের পেজ", "সর্বশেষ খবর", "ফটো ও ভিডিও", "আর্কাইভ", "রিপোর্টার প্রোফাইল", "বিজ্ঞাপন দিন", "যোগাযোগ"],
    packages: [
      { name: "লোকাল", price: 15000, days: "৭ দিন", for: "জেলা/উপজেলা পোর্টাল", items: ["রেডি নিউজ থিম", "১০টা ক্যাটাগরি", "ব্রেকিং নিউজ", "৩ জন রিপোর্টার অ্যাকাউন্ট", "বিজ্ঞাপনের জায়গা", "১ বছর হোস্টিং ও SSL ফ্রি", "৩ মাস সাপোর্ট"] },
      { name: "স্ট্যান্ডার্ড", price: 25000, days: "১৫ দিন", for: "চলমান অনলাইন পত্রিকা", pop: true, items: ["কাস্টম হোমপেজ লেআউট", "যত খুশি ক্যাটাগরি", "রিপোর্টার + এডিটর প্যানেল", "AdSense সেটআপ", "Google News উপযোগী SEO", "১ বছর হোস্টিং ও SSL ফ্রি", "৬ মাস সাপোর্ট"] },
      { name: "জাতীয়", price: 40000, days: "২৫ দিন", for: "বড় পত্রিকা ও মিডিয়া হাউস", items: ["পুরো কাস্টম ডিজাইন", "যত খুশি রিপোর্টার ও এডিটর", "ভিডিও ও ফটো গ্যালারি", "ই-পেপার সেকশন", "স্পিড ও ভিড় সামলানোর অপটিমাইজেশন", "১ বছর হোস্টিং ও SSL ফ্রি", "১২ মাস সাপোর্ট"] },
    ],
    addons: ["ই-পেপার", "পুরনো সাইট থেকে খবর আনা", "লোগো ও ব্র্যান্ডিং", "নিউজ অ্যাপ (Android)", "রিপোর্টার ট্রেনিং"],
    needs: ["পোর্টালের নাম ও লোগো", "ক্যাটাগরির তালিকা", "রিপোর্টার ও এডিটরের তালিকা", "পুরনো সাইট থাকলে তার লিংক"],
    faq: [
      ["কত জন রিপোর্টার যুক্ত করা যাবে?", "প্যাকেজ অনুযায়ী — জাতীয় প্যাকেজে যত খুশি। প্রত্যেকের আলাদা লগইন থাকবে।"],
      ["AdSense পেতে সাহায্য করবেন?", "AdSense-এর নিয়ম মেনে সাইট সাজিয়ে দেব আর আবেদন সেটআপ করে দেব। অনুমোদন দেওয়া Google-এর সিদ্ধান্ত।"],
      ["আগের সাইট থেকে খবর আনা যাবে?", "হ্যাঁ, বেশিরভাগ ক্ষেত্রে পুরনো খবর নতুন সাইটে আনা যায় — আগে দেখে জানিয়ে দেব।"],
      ["অনেক পাঠক এলে সাইট ধীর হবে?", "না। সাইট Cloudflare-এর নেটওয়ার্কে চলে, তাই ভাইরাল খবরের সময়ও দ্রুত থাকে।"],
      ["বাংলা লেখা কি ঠিকমতো দেখাবে?", "হ্যাঁ। বাংলা ইউনিকোডে লেখা, সুন্দর বাংলা ফন্টে — Avro দিয়ে সরাসরি লেখা যায়।"],
    ],
  },
];

export const serviceBySlug = (slug: string) => SERVICES.find((s) => s.slug === slug);

const tk = (n: number) => "৳" + n.toLocaleString("bn-BD");
const minPrice = (s: Service) => Math.min(...s.packages.map((p) => p.price));
const minDays = (s: Service) => s.packages[0]!.days;

/** WhatsApp লিংক — আগে থেকে লেখা মেসেজসহ; নম্বর না থাকলে যোগাযোগ পেজ */
const waLink = (support: string, text: string) =>
  support ? `https://wa.me/88${support}?text=${encodeURIComponent(text)}` : "/contact";

const STEPS: [IconName, string, string][] = [
  ["message-circle", "ফ্রি আলোচনা", "আপনার ব্যবসা, পছন্দ আর বাজেট শুনে সঠিক প্যাকেজ বলে দেব।"],
  ["palette", "ডিজাইন", "আপনার ব্র্যান্ড অনুযায়ী ডিজাইন দেখাব, পছন্দমতো বদলাব।"],
  ["settings", "কনটেন্ট ও সেটআপ", "লেখা, ছবি, পণ্য বা সেবা বসানো আর সব ফিচার চালু।"],
  ["rocket", "লাইভ", "আপনার ডোমেইনে সাইট চালু, Google-এ জমা।"],
  ["life-buoy", "সাপোর্ট", "চালানো শিখিয়ে দেব, প্যাকেজ অনুযায়ী সাপোর্ট।"],
];

const PROMISES: [IconName, string, string][] = [
  ["hourglass", "সময়মতো ডেলিভারি", "প্রতিটা প্যাকেজের ডেলিভারির দিন আগেই লেখা"],
  ["shield-check", "১ বছর হোস্টিং ফ্রি", "SSL আর নিয়মিত ব্যাকআপসহ"],
  ["key-round", "সব আপনার নামে", "ডোমেইন আর কনটেন্টের মালিক আপনি"],
  ["life-buoy", "বাংলায় সাপোর্ট", "ফোন আর WhatsApp-এ"],
];

const WHY: [IconName, string, string][] = [
  ["zap", "দ্রুত লোড", "Cloudflare-এর বিশ্বজুড়ে নেটওয়ার্কে চলে — ধীর নেটেও দ্রুত খোলে।"],
  ["search", "প্রথম দিন থেকে SEO", "সঠিক শিরোনাম, স্ট্রাকচার্ড ডাটা আর সাইটম্যাপ — Google সহজে বোঝে।"],
  ["smartphone", "আগে মোবাইল", "বেশিরভাগ ভিজিটর মোবাইলে — তাই ডিজাইন শুরু মোবাইল থেকে।"],
  ["shield-check", "নিরাপদ", "HTTPS, নিয়মিত ব্যাকআপ আর নিরাপত্তা আপডেট আমাদের দায়িত্ব।"],
  ["layout-dashboard", "বাংলায় সহজ প্যানেল", "লেখা, ছবি, দাম — নিজেই বদলাতে পারবেন, কোড ছাড়া।"],
  ["receipt", "লুকানো খরচ নেই", "দাম, ডেলিভারির সময় আর পরের বছরের খরচ — আগেই লিখিতভাবে।"],
];

/* ---------- নিশ অনুযায়ী ছোট ব্রাউজার-মকআপ (শুধু HTML/CSS) ---------- */
const MockFrame = ({ url, children }: { url: string; children: unknown }) => (
  <div class="sv-mock" aria-hidden="true">
    <div class="sv-mock-bar"><i></i><i></i><i></i><span>{url}</span></div>
    <div class="sv-mock-body">{children}</div>
  </div>
);

const Mock = ({ s }: { s: Service }) => {
  switch (s.mock) {
    case "shop":
      return (
        <MockFrame url="yourbrand.com">
          <div class="mk-nav"><b>YOUR BRAND</b><span>🛒 ২</span></div>
          <div class="mk-banner"><b>ঈদ কালেকশন</b><small>২০% ছাড়</small></div>
          <div class="mk-grid">
            {["#fde68a", "#fbcfe8", "#bfdbfe", "#bbf7d0"].map((c, i) => (
              <div class="mk-prod"><div style={`background:${c}`}></div><small>পণ্য {bn(i + 1)}</small><b>৳{bn(990 + i * 250)}</b></div>
            ))}
          </div>
          <div class="mk-pill">✓ নতুন অর্ডার — ঢাকা</div>
        </MockFrame>
      );
    case "doctor":
      return (
        <MockFrame url="dr-yourname.com">
          <div class="mk-doc">
            <div class="mk-avatar">👨‍⚕️</div>
            <div><b>ডা. আপনার নাম</b><small>MBBS, FCPS (মেডিসিন)</small><small>⭐ ১২ বছরের অভিজ্ঞতা</small></div>
          </div>
          <div class="mk-slots">
            <small>চেম্বারের সময়</small>
            <div>{["শনি ৫টা", "সোম ৫টা", "বুধ ৫টা"].map((t) => <span>{t}</span>)}</div>
          </div>
          <div class="mk-form"><span>নাম</span><span>মোবাইল</span><b>সিরিয়াল নিন</b></div>
          <div class="mk-pill">✓ নতুন সিরিয়াল — #১৪</div>
        </MockFrame>
      );
    case "local":
      return (
        <MockFrame url="yourcafe.com">
          <div class="mk-nav"><b>☕ আপনার ক্যাফে</b><span>📍 ম্যাপ</span></div>
          <div class="mk-banner"><b>আজকের স্পেশাল</b><small>খোলা: সকাল ১০টা – রাত ১১টা</small></div>
          <div class="mk-menu">
            {[["চিকেন বার্গার", "২৫০"], ["কোল্ড কফি", "১৮০"], ["পাস্তা", "৩২০"]].map(([n, p]) => <div><span>{n}</span><b>৳{p}</b></div>)}
          </div>
          <div class="mk-pill">⭐ ৪.৮ — Google রিভিউ</div>
        </MockFrame>
      );
    case "portfolio":
      return (
        <MockFrame url="yourname.com">
          <div class="mk-hello"><b>হ্যালো, আমি আপনার নাম</b><small>UI/UX ডিজাইনার ও ফটোগ্রাফার</small></div>
          <div class="mk-gal">
            {["#c4b5fd", "#fbcfe8", "#a5f3fc", "#fde68a", "#bbf7d0", "#fecaca"].map((c) => <div style={`background:${c}`}></div>)}
          </div>
          <div class="mk-form"><span>আপনার ইমেইল</span><b>যোগাযোগ</b></div>
          <div class="mk-pill">✉️ নতুন ক্লায়েন্টের মেসেজ</div>
        </MockFrame>
      );
    default:
      return (
        <MockFrame url="yournews.com">
          <div class="mk-nav mk-nav-news"><b>দৈনিক আপনার পত্রিকা</b><span>বাংলা</span></div>
          <div class="mk-ticker"><b>ব্রেকিং</b><span>সর্বশেষ খবর এখানে স্ক্রল করবে…</span></div>
          <div class="mk-news">
            <div class="mk-lead"><div></div><b>প্রধান খবরের শিরোনাম</b></div>
            <div class="mk-list">{[1, 2, 3].map(() => <div><i></i><span></span></div>)}</div>
          </div>
          <div class="mk-pill">📈 এখন পড়ছে ২,৪৫০ জন</div>
        </MockFrame>
      );
  }
};

const CtaBand = ({ support, text, title }: { support: string; text: string; title: string }) => (
  <section class="sv-sec">
    <div class="wrap">
      <div class="sv-cta">
        <div>
          <h2>{title}</h2>
          <p>আলোচনা ফ্রি — আপনার কী দরকার শুনে সঠিক প্যাকেজ, খরচ আর ডেলিভারির দিন লিখিতভাবে জানিয়ে দেব।</p>
          <ul class="sv-cta-chips">{["ফ্রি আলোচনা", "১ বছর হোস্টিং ফ্রি", "অর্ডারে কোনো কমিশন নেই", "বাংলায় সাপোর্ট"].map((x) => <li>✓ {x}</li>)}</ul>
        </div>
        <div class="sv-cta-btns">
          <a class="btn sv-btn-wa" href={waLink(support, text)} target="_blank" rel="noopener"><Icon name="message-circle" size="sm" /> WhatsApp-এ কথা বলুন</a>
          {support && <a class="btn sv-btn-ghost" href={`tel:${support}`}><Icon name="phone" size="sm" /> {bn(support)}</a>}
        </div>
      </div>
    </div>
  </section>
);

const Head = ({ kicker, title, sub }: { kicker?: string; title: string; sub?: string }) => (
  <div class="sv-head">
    {kicker && <span class="sv-kick">{kicker}</span>}
    <h2>{title}</h2>
    {sub && <p>{sub}</p>}
  </div>
);

const Steps = () => (
  <section class="sv-sec">
    <div class="wrap">
      <Head kicker="কাজের ধাপ" title="আলোচনা থেকে লাইভ — ৫ ধাপে" sub="প্রতিটা ধাপে আপনাকে দেখিয়ে, আপনার মতামত নিয়ে এগোই।" />
      <ol class="sv-steps">
        {STEPS.map(([ic, t, d], i) => (
          <li><span class="sv-step-ic"><Icon name={ic} /></span><span class="sv-step-n">ধাপ {bn(i + 1)}</span><b>{t}</b><small>{d}</small></li>
        ))}
      </ol>
    </div>
  </section>
);

const Faq = ({ faq }: { faq: [string, string][] }) => (
  <div class="sv-faq">{faq.map(([q, a], i) => <details open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}</div>
);

/** মোবাইলে নিচে আটকে থাকা যোগাযোগের বার */
const StickyBar = ({ support, text, price }: { support: string; text: string; price?: number }) => (
  <div class="sv-sticky">
    {price ? <div><small>শুরু</small><b>{tk(price)}</b></div> : <div><b>ফ্রি আলোচনা</b></div>}
    <a class="btn sv-btn-wa" href={waLink(support, text)} target="_blank" rel="noopener"><Icon name="message-circle" size="sm" /> WhatsApp</a>
  </div>
);

/* ---------- /services ---------- */
export const ServicesIndexPage = ({ support }: { support: string }) => (
  <div class="sv-page">
    <section class="sv-hero sv-hero-idx">
      <div class="wrap">
        <div class="sv-hero-txt sv-center">
          <span class="sv-kick sv-kick-hero"><Icon name="sparkles" size="sm" /> ওয়েবসাইট ডেভেলপমেন্ট সার্ভিস</span>
          <h1>আপনার ব্যবসার ওয়েবসাইট — <em>আমরা বানিয়ে দিই</em></h1>
          <p>ই-কমার্স, ডাক্তার ও ক্লিনিক, লোকাল বিজনেস, পোর্টফোলিও আর নিউজ পোর্টাল। ডিজাইন থেকে লাইভ, হোস্টিং আর সাপোর্টসহ — সব এক জায়গায়, বাংলায়।</p>
          <div class="sv-hero-btns">
            <a class="btn sv-btn-main" href={waLink(support, "আমি একটা ওয়েবসাইট বানাতে চাই, বিস্তারিত জানতে চাই।")} target="_blank" rel="noopener"><Icon name="message-circle" size="sm" /> ফ্রি আলোচনা</a>
            <a class="btn sv-btn-ghost-d" href="#services">সার্ভিস ও দাম দেখুন <Icon name="arrow-right" size="sm" /></a>
          </div>
        </div>
        <ul class="sv-promise">{PROMISES.map(([ic, t, d]) => <li><Icon name={ic} /><div><b>{t}</b><small>{d}</small></div></li>)}</ul>
      </div>
    </section>

    <section class="sv-sec" id="services">
      <div class="wrap">
        <Head kicker="আমাদের সার্ভিস" title="কোন ওয়েবসাইট লাগবে?" sub="প্রতিটা ধরনের জন্য আলাদা ডিজাইন, ফিচার আর প্যাকেজ।" />
        <div class="sv-grid">
          {SERVICES.map((s) => (
            <a class="sv-card" href={`/services/${s.slug}`} style={`--sv:${s.color}`}>
              <div class="sv-card-mock"><Mock s={s} /></div>
              <div class="sv-card-body">
                <span class="sv-ic"><Icon name={s.icon} /></span>
                <h3>{s.name}</h3>
                <p>{s.card}</p>
                <div class="sv-card-meta"><span>শুরু <b>{tk(minPrice(s))}</b></span><span><Icon name="hourglass" size="sm" /> {minDays(s)}ে লাইভ</span></div>
                <span class="sv-more">বিস্তারিত ও প্যাকেজ <Icon name="arrow-right" size="sm" /></span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>

    <section class="sv-sec sv-soft">
      <div class="wrap">
        <Head kicker={`কেন ${PLATFORM_NAME}`} title="শুধু সুন্দর না — কাজের ওয়েবসাইট" sub="বাংলাদেশের সেলারদের জন্য SellxBD বানাতে গিয়ে যা শিখেছি, সেটাই আপনার সাইটে।" />
        <div class="sv-why">{WHY.map(([ic, t, d]) => <div><span class="sv-ic"><Icon name={ic} /></span><b>{t}</b><small>{d}</small></div>)}</div>
      </div>
    </section>

    <section class="sv-sec">
      <div class="wrap">
        <Head kicker="দামের তুলনা" title="এক নজরে সব প্যাকেজ" />
        <div class="sv-table-wrap">
          <table class="sv-table">
            <thead><tr><th>সার্ভিস</th>{["বেসিক", "জনপ্রিয়", "বড়"].map((h) => <th>{h}</th>)}</tr></thead>
            <tbody>
              {SERVICES.map((s) => (
                <tr>
                  <td><a href={`/services/${s.slug}#packages`} style={`--sv:${s.color}`}><Icon name={s.icon} size="sm" /> {s.short}</a></td>
                  {s.packages.map((p) => <td><b>{tk(p.price)}</b><small>{p.name} · {p.days}</small></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p class="sv-note">দাম এককালীন, ডোমেইন আলাদা। সব প্যাকেজে ১ বছর হোস্টিং ও SSL ফ্রি।</p>
      </div>
    </section>

    <Steps />

    <section class="sv-sec sv-soft">
      <div class="wrap sv-narrow">
        <Head kicker="প্রশ্নোত্তর" title="সাধারণ প্রশ্ন" />
        <Faq faq={INDEX_FAQ} />
      </div>
    </section>
    <CtaBand support={support} title="কোন ওয়েবসাইট লাগবে, এখনো ঠিক করেননি?" text="আমি একটা ওয়েবসাইট বানাতে চাই, কোনটা লাগবে বুঝতে সাহায্য চাই।" />
    <StickyBar support={support} text="আমি একটা ওয়েবসাইট বানাতে চাই, বিস্তারিত জানতে চাই।" />
  </div>
);

export const INDEX_FAQ: [string, string][] = [
  ["ওয়েবসাইট বানাতে মোট কত খরচ?", "ধরন আর ফিচার অনুযায়ী — পোর্টফোলিও শুরু ৳৫,০০০ থেকে, ই-কমার্স ৳২০,০০০ থেকে। প্রতিটা প্যাকেজে ১ বছরের হোস্টিং ও SSL ফ্রি।"],
  ["ডোমেইন কি দামের মধ্যে?", "ডোমেইন আলাদা — আপনার নামে কিনে দিতে পারি, অথবা আপনার আগের ডোমেইন যুক্ত করে দেব।"],
  ["টাকা কীভাবে দেব?", "সাধারণত কাজ শুরুর সময় অর্ধেক আর লাইভের আগে বাকি অর্ধেক — bKash, Nagad বা ব্যাংকে।"],
  ["সাইট বানানোর পর নিজে চালাতে পারব?", "হ্যাঁ। বাংলায় সহজ প্যানেল থাকবে আর আমরা চালানো শিখিয়ে দেব।"],
  ["ডিজাইন পছন্দ না হলে?", "লাইভের আগে ডিজাইন দেখিয়ে আপনার মতামত নিই আর পছন্দমতো বদলাই — আপনি রাজি হলে তবেই লাইভ।"],
];

/* ---------- /services/<slug> ---------- */
export const ServicePage = ({ s, support }: { s: Service; support: string }) => {
  const ask = `আমি ${s.name} বানাতে চাই, বিস্তারিত জানতে চাই।`;
  return (
    <div class="sv-page" style={`--sv:${s.color}`}>
      <section class="sv-hero">
        <div class="wrap sv-hero-grid">
          <div class="sv-hero-txt">
            <span class="sv-kick sv-kick-hero"><Icon name={s.icon} size="sm" /> {s.name}</span>
            <h1>{s.h1} <em>{s.h1em}</em></h1>
            <p>{s.sub}</p>
            <ul class="sv-hero-ticks">
              <li><Icon name="hourglass" size="sm" /> {minDays(s)}ে লাইভ</li>
              <li><Icon name="shield-check" size="sm" /> ১ বছর হোস্টিং ফ্রি</li>
              <li><Icon name="tag" size="sm" /> শুরু {tk(minPrice(s))}</li>
            </ul>
            <div class="sv-hero-btns">
              <a class="btn sv-btn-main" href={waLink(support, ask)} target="_blank" rel="noopener"><Icon name="message-circle" size="sm" /> ফ্রি আলোচনা</a>
              <a class="btn sv-btn-ghost-d" href="#packages">প্যাকেজ ও দাম <Icon name="arrow-right" size="sm" /></a>
            </div>
          </div>
          <div class="sv-hero-vis"><Mock s={s} /></div>
        </div>
      </section>

      <section class="sv-strip">
        <div class="wrap"><ul>{PROMISES.map(([ic, t, d]) => <li><Icon name={ic} /><div><b>{t}</b><small>{d}</small></div></li>)}</ul></div>
      </section>

      <section class="sv-sec">
        <div class="wrap">
          <Head kicker="কাদের জন্য" title={`${s.name} — কাদের দরকার`} />
          <div class="sv-for">{s.forWho.map(([ic, t]) => <div><span class="sv-ic"><Icon name={ic} /></span><b>{t}</b></div>)}</div>
        </div>
      </section>

      <section class="sv-sec sv-soft">
        <div class="wrap">
          <Head kicker="পার্থক্যটা দেখুন" title="ওয়েবসাইট আগে আর পরে" />
          <div class="sv-vs">
            <div class="sv-vs-bad"><h3><Icon name="triangle-alert" /> এখন যা হচ্ছে</h3><ul>{s.pains.map((x) => <li>{x}</li>)}</ul></div>
            <div class="sv-vs-arrow"><Icon name="arrow-right" /></div>
            <div class="sv-vs-good"><h3><Icon name="circle-check-big" /> আমাদের ওয়েবসাইটে</h3><ul>{s.gains.map((x) => <li>{x}</li>)}</ul></div>
          </div>
        </div>
      </section>

      <section class="sv-sec">
        <div class="wrap">
          <Head kicker="ফিচার" title="যা যা থাকছে" sub="সব প্যাকেজেই মোবাইল-বান্ধব ডিজাইন, SSL আর বাংলায় অ্যাডমিন প্যানেল।" />
          <div class="sv-features">{s.features.map(([ic, t, d]) => <div><span class="sv-ic"><Icon name={ic} /></span><b>{t}</b><small>{d}</small></div>)}</div>
          <div class="sv-pages">
            <b>সাইটে যে পেজগুলো থাকবে:</b>
            <div>{s.pages.map((p) => <span>{p}</span>)}</div>
          </div>
          {s.demo && <p class="sv-demo"><a class="btn sv-btn-ghost-d" href={s.demo.href}><Icon name="eye" size="sm" /> {s.demo.label}</a></p>}
        </div>
      </section>

      <section class="sv-sec sv-soft" id="packages">
        <div class="wrap">
          <Head kicker="প্যাকেজ ও দাম" title="আপনার জন্য সঠিক প্যাকেজ বাছুন" sub="দাম এককালীন — সাথে ১ বছর হোস্টিং ও SSL ফ্রি।" />
          <div class="sv-plans">
            {s.packages.map((p) => (
              <div class={`sv-plan${p.pop ? " sv-plan-pop" : ""}`}>
                {p.pop && <span class="sv-badge">সবচেয়ে জনপ্রিয়</span>}
                <h3>{p.name}</h3>
                <small class="sv-plan-for">{p.for}</small>
                <div class="sv-price"><b>{tk(p.price)}</b><span>থেকে</span></div>
                <div class="sv-days"><Icon name="hourglass" size="sm" /> ডেলিভারি {p.days}</div>
                <ul class="sv-ticks">{p.items.map((x) => <li>{x}</li>)}</ul>
                <a href={waLink(support, `আমি ${s.name} — "${p.name}" প্যাকেজ (${tk(p.price)}) নিয়ে জানতে চাই।`)} target="_blank" rel="noopener" class={`btn btn-block ${p.pop ? "sv-btn-main" : "sv-btn-ghost-d"}`}>এই প্যাকেজ নিন</a>
              </div>
            ))}
          </div>
          <div class="sv-extra">
            <div><b><Icon name="plus" size="sm" /> চাইলে যোগ করা যায়</b><div class="sv-chips">{s.addons.map((a) => <span>{a}</span>)}</div></div>
            <div><b><Icon name="paperclip" size="sm" /> আপনার কাছ থেকে যা লাগবে</b><ul class="sv-ticks sv-ticks-sm">{s.needs.map((n) => <li>{n}</li>)}</ul></div>
          </div>
          <p class="sv-note">ডোমেইন আলাদা। দরকার অনুযায়ী ফিচার বাড়ানো-কমানো যায় — আলোচনায় চূড়ান্ত দাম আর পরের বছরের খরচ লিখিতভাবে জানাব।</p>
        </div>
      </section>

      <Steps />

      <section class="sv-sec sv-soft">
        <div class="wrap sv-narrow">
          <Head kicker="প্রশ্নোত্তর" title="সাধারণ প্রশ্ন" />
          <Faq faq={s.faq} />
        </div>
      </section>

      <section class="sv-sec">
        <div class="wrap">
          <Head title="আমাদের অন্য সার্ভিস" />
          <div class="sv-other">
            {SERVICES.filter((x) => x.slug !== s.slug).map((x) => (
              <a href={`/services/${x.slug}`} style={`--sv:${x.color}`}><span class="sv-ic"><Icon name={x.icon} /></span><div><b>{x.name}</b><small>শুরু {tk(minPrice(x))}</small></div><Icon name="arrow-right" size="sm" /></a>
            ))}
          </div>
        </div>
      </section>

      <CtaBand support={support} title={`আপনার ${s.short} ওয়েবসাইট নিয়ে কথা বলি`} text={ask} />
      <StickyBar support={support} text={ask} price={minPrice(s)} />
    </div>
  );
};

/** Google-এর জন্য স্ট্রাকচার্ড ডাটা: Service + দাম + FAQ */
export function serviceJsonLd(s: Service, url: string, base: string): unknown[] {
  const prices = s.packages.map((p) => p.price);
  return [
    {
      "@context": "https://schema.org", "@type": "Service", name: s.name, serviceType: s.name, description: s.description, url,
      areaServed: { "@type": "Country", name: "Bangladesh" },
      provider: { "@type": "Organization", name: PLATFORM_NAME, url: base },
      offers: { "@type": "AggregateOffer", priceCurrency: "BDT", lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length },
      hasOfferCatalog: {
        "@type": "OfferCatalog", name: `${s.name} প্যাকেজ`,
        itemListElement: s.packages.map((p) => ({ "@type": "Offer", name: p.name, price: p.price, priceCurrency: "BDT", description: p.items.join(", ") })),
      },
    },
    faqLd(s.faq),
  ];
}
export const faqLd = (faq: [string, string][]) => ({
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
});
export const servicesListLd = (base: string) => ({
  "@context": "https://schema.org", "@type": "ItemList",
  itemListElement: SERVICES.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.name, url: `${base}/services/${s.slug}` })),
});
