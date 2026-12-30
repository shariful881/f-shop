import DEMO_ALIAS from "../data/demo-alias.json";
import { getLang } from "../i18n";
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** ইংরেজি অঙ্ক → বাংলা অঙ্ক */
export function bn(v: string | number): string {
  // ইংরেজি মোডে অঙ্ক ইংরেজিতেই
  if (getLang() === "en") return String(v);
  return String(v).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]!);
}

/**
 * মোবাইল, WhatsApp, বিকাশ/নগদ, ব্যাংক অ্যাকাউন্ট নম্বর সবসময় ইংরেজি অঙ্কে (মোঃ, ২৬ নভেম্বর):
 * বাংলা অঙ্ক কপি করে ফোনে/বিকাশে দিলে চলে না। দোকানদার বাংলা অঙ্কে লিখলেও ইংরেজিতে দেখায়।
 */
export function enNum(v: string | number | null | undefined): string {
  return String(v ?? "").replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));
}

/** ১২৫০ → ৳১,২৫০ */
export function taka(n: number): string {
  const v = Math.round(n);
  const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (v < 0 ? "-৳" : "৳") + bn(s);
}

/** UTC সময় ('YYYY-MM-DD HH:MM:SS') → ঢাকার সময়, যেমন 14/11/2026, 09:38 AM */
/** অর্ডার কতক্ষণ আগে এসেছে — "৪৫ মিনিট আগে", "১ ঘণ্টা ৩০ মিনিট আগে", "গতকাল", "৩ দিন আগে" */
export function agoBn(utc: string | null | undefined, now = Date.now()): string {
  if (!utc) return "—";
  const t = Date.parse(utc.replace(" ", "T") + (utc.endsWith("Z") ? "" : "Z"));
  if (isNaN(t)) return "—";
  const m = Math.max(0, Math.floor((now - t) / 60000));
  if (m < 1) return "এইমাত্র";
  if (m < 60) return `${bn(m)} মিনিট আগে`;
  const h = Math.floor(m / 60);
  if (h < 6) return m % 60 ? `${bn(h)} ঘণ্টা ${bn(m % 60)} মিনিট আগে` : `${bn(h)} ঘণ্টা আগে`;
  if (h < 24) return `${bn(h)} ঘণ্টা আগে`;
  const d = Math.floor(h / 24);
  return d === 1 ? "গতকাল" : `${bn(d)} দিন আগে`;
}

export function dhakaTime(utc: string | null | undefined): string {
  if (!utc) return "—";
  const d = new Date(utc.replace(" ", "T") + (utc.endsWith("Z") ? "" : "Z"));
  if (isNaN(d.getTime())) return utc;
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dhaka",
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
  }).format(d);
}

/** YouTube লিংক থেকে ভিডিও আইডি */
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1]! : null;
}

/**
 * ডেমো/নিশের ছবির ফাইল: "demo/<file>" → "/demo-img/<file>"।
 * আগের নাম (sutokotha-01.jpg, …-banner-1.jpg) নতুন SEO নামে (demo-alias.json — demo/niches.py বানায়)।
 */
export function demoImagePath(file: string): string {
  const m = file.match(/^([a-z0-9-]+)\.jpg$/);
  const to = m ? (DEMO_ALIAS as Record<string, string>)[m[1]!] : undefined;
  return `/demo-img/${to ? `${to}.jpg` : file}`;
}

export function imageUrl(key: string | null | undefined): string {
  if (!key) return "/img/placeholder.svg";
  // ডেমো/নিশের ছবি সব দোকানে এক জায়গা থেকে (সাইটের নিজের ফাইল) — দোকানের জায়গায় গোনা হয় না
  return key.startsWith("demo/") ? demoImagePath(key.slice(5)) : `/img/${key}`;
}

/** রঙিন/গাঢ় জমিনের লোগো: আমাদের বানানো demo/<নাম>-logo.svg হলে তার সাদা রূপ, নইলে একই ছবি */
export const logoOnDark = (key: string | null | undefined): string => imageUrl((key || "").replace(/^(demo\/[a-z0-9-]+-logo)\.svg$/, "$1-white.svg"));

export function discountPercent(price: number, compare: number | null): number {
  if (!compare || compare <= price) return 0;
  return Math.round(((compare - price) / compare) * 100);
}
