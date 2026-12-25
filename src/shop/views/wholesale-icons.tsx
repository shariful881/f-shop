/** পাইকারি সাইটের পণ্য-আইকন (নিজের আঁকা) — ক্যাটাগরিতে, আর ছবি না দেওয়া পণ্যে */
import { raw } from "hono/html";

const ART: Record<string, string> = {
  bra: '<path d="M13 8v11M51 8v11"/><path d="M8 27c5-1 5-8 5-8 6 0 12 4 19 10 7-6 13-10 19-10 0 0 0 7 5 8"/><path d="M8 27v9c6 0 8 9 16 9 5 0 7-3 8-7 1 4 3 7 8 7 8 0 10-9 16-9v-9"/><path d="M32 29v9"/>',
  panty: '<path d="M9 17h46l-2 14c-9 0-14 7-15 16H26c-1-9-6-16-15-16z"/><path d="M9.700 22h44.600"/><path d="M27 42h10"/>',
  makeup: '<path d="M14 32h14v22H14z"/><path d="M16.500 32V21h9v11"/><path d="M16.500 21v-5l9-7v12"/><circle cx="45" cy="41" r="12"/><path d="M36.500 41h17"/><path d="M38 23c2-5 12-5 14 0"/>',
  mask: '<path d="M14 24c7 0 11-5 18-5s11 5 18 5v12c0 8-9 13-18 13s-18-5-18-13z"/><path d="M14 27c-7 0-8 11 1 12M50 27c7 0 8 11-1 12"/><path d="M21 30h22M21 36h22"/>',
  glove: '<path d="M22 56V41l-8-9c-2-3 1-6 4-4l5 5V13c0-4 5-4 5 0v13-17c0-4 5-4 5 0v17-14c0-4 5-4 5 0v16-9c0-4 5-4 5 0v20c0 7-3 9-3 17z"/><path d="M22 49h18"/>',
  sock: '<path d="M24 8h17v26c0 5-3 7-7 10l-9 8c-5 4-12 2-14-3-1-4 1-7 4-9 5-3 9-5 9-10z"/><path d="M24 15h17"/><path d="M33 44c-1-4 2-8 8-9"/><path d="M13 42c4 1 7 4 7 11"/>',
  hijab: '<path d="M32 8c-12 0-17 9-17 20 0 12-5 17-7 26h48c-2-9-7-14-7-26 0-11-5-20-17-20z"/><path d="M32 17c-6 0-9 5-9 11s4 11 9 11 9-5 9-11-3-11-9-11z"/><path d="M20 54c2-9 7-12 12-15"/>',
  box: '<path d="M9 20 32 9l23 11v25L32 56 9 45z"/><path d="M9 20l23 11 23-11M32 31v25M20 14.500 43 26v8"/>',
};
const WORDS: [RegExp, string][] = [
  [/হাত\s*-?মোজা|হাতমোজা|গ্লাভস|gloves?/i, "glove"], [/মোজা|সকস|socks?/i, "sock"], [/ব্রা|bra|সেমিজ|সেমিস|শেমিজ/i, "bra"], [/পেন্টি|প্যান্টি|pant(y|ies)|আন্ডারওয়/i, "panty"],
  [/মাস্ক|mask/i, "mask"], [/মেকআপ|মেক-আপ|কসমেটিক|লিপস্টিক|makeup|cosmetic/i, "makeup"], [/হিজাব|নিকাব|নিকাপ|নেকাব|ওড়না|hijab|niqab/i, "hijab"],
];
export const artFor = (...names: (string | null | undefined)[]) => { for (const n of names) for (const [re, k] of WORDS) if (n && re.test(n)) return k; return "box"; };
export const Art = ({ k, size = 64 }: { k: string; size?: number }) =>
  raw(`<svg class="fx-art" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[k] ?? ART.box}</svg>`);
const UI = {
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', cart: '<path d="M3 4h2l2.500 11h10L20 7H6"/><circle cx="9" cy="19" r="1.500"/><circle cx="16" cy="19" r="1.500"/>',
  store: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0zM10 20v-5h4v5"/>', search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.500-4.500"/>',
  phone: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>', home: '<path d="m3 11 9-7 9 7M6 9v11h12V9"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>', check: '<path d="m5 12 5 5 9-10"/>',
};
export const Ui = ({ n, size = 20 }: { n: keyof typeof UI; size?: number }) =>
  raw(`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI[n]}</svg>`);
