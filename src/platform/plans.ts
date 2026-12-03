/**
 * SellxBD-এর প্ল্যান (১৫ নভেম্বর ২০২৬ থেকে)।
 * সব প্ল্যানে সব ফিচার — পার্থক্য শুধু মাসে কতটা কনফার্ম অর্ডার, কতজন স্টাফ আর নিজের ডোমেইন।
 * দাম/সীমা সুপার অ্যাডমিনের সেটিংস (plan_<key>_price / _orders / _extra / _staff) থেকে বদলানো যায় — কোড লাগে না।
 */
import type { PlatformSettings } from "./billing";

export type PlanKey = "free" | "small" | "grow" | "big";
export const PLAN_KEYS: PlanKey[] = ["free", "small", "grow", "big"];
export const isPlan = (v: unknown): v is PlanKey => typeof v === "string" && (PLAN_KEYS as string[]).includes(v);

export type Plan = {
  key: PlanKey;
  name: string;
  price: number;   // মাসিক ৳
  orders: number;  // মাসে কনফার্ম অর্ডার
  extra: number;   // সীমার পরে প্রতি অর্ডার ৳ (দশমিক হতে পারে; মাস শেষে মোট হিসাব করে উপরের পূর্ণ টাকায়)
  staff: number;   // মালিক ছাড়া কতজন স্টাফ প্ল্যানে আছে
  domain: boolean; // নিজের ডোমেইন
  storage: number; // ছবির জায়গা, MB
  for: string;
};

/**
 * ১৫ নভেম্বর ২০২৬ (বিকেল) থেকে — প্যাকেজে প্রতি অর্ডার কমপক্ষে ৳২, বড় প্যাকেজে সস্তা;
 * সীমার পরে বাড়তি অর্ডার ৳৫/৪/৩ (ফ্রি-তে ৳৮, যাতে প্ল্যানের ক্রম ঠিক থাকে)।
 */
const DEFAULTS: Record<PlanKey, Plan> = {
  free: { key: "free", name: "প্যাকেজ নেই", price: 0, orders: 30, extra: 8, staff: 0, domain: false, storage: 50, for: "টাকা দেওয়া প্যাকেজ চালু নেই (ফ্রি প্ল্যান ৩ ডিসেম্বর ২০২৬ থেকে বন্ধ)" },
  small: { key: "small", name: "ছোট দোকান", price: 449, orders: 150, extra: 5, staff: 1, domain: true, storage: 300, for: "ফেসবুক পেজের বিক্রেতা" },
  grow: { key: "grow", name: "বাড়ন্ত", price: 999, orders: 400, extra: 4, staff: 4, domain: true, storage: 1024, for: "নিয়মিত অ্যাড চালান যারা" },
  big: { key: "big", name: "বড় ব্র্যান্ড", price: 1999, orders: 1000, extra: 3, staff: 14, domain: true, storage: 3072, for: "দল আর গুদাম আছে যাদের" },
};

/** আগের দাম — নতুন দাম আসার আগে খোলা দোকানে ৩০ দিন (settings old_prices_until পর্যন্ত) এটাই চলে */
const LEGACY: Record<PlanKey, Plan> = {
  free: { ...DEFAULTS.free, orders: 30, extra: 3 },
  small: { ...DEFAULTS.small, price: 399, orders: 300, extra: 1 },
  grow: { ...DEFAULTS.grow, price: 799, orders: 1500, extra: 0.5 },
  big: { ...DEFAULTS.big, price: 1499, orders: 5000, extra: 0.3 },
};

/** নতুন দোকানের প্রথম প্যাকেজ (ফ্রি প্ল্যান নেই, ৩ ডিসেম্বর ২০২৬) */
export const FIRST_PLAN: PlanKey = "small";
/** বিক্রির প্যাকেজ — "free" এখন শুধু "প্যাকেজ নেই" বোঝায়, দেখানো হয় না */
export const PAID_KEYS: PlanKey[] = ["small", "grow", "big"];
/** পুরনো ট্রায়ালে কোন প্ল্যানের সুবিধা */
export const TRIAL_PLAN: PlanKey = "grow";
/** বাৎসরিক: ১২ মাসে ১৫% ছাড়; ৬ মাসে ১০% ছাড় */
export const YEARLY_OFF = 0.15;
export const CYCLES = [1, 6, 12] as const;
export type Cycle = (typeof CYCLES)[number];
export const isCycle = (n: number): n is Cycle => (CYCLES as readonly number[]).includes(n);

const f = (s: PlatformSettings, key: string, def: number) => {
  const n = parseFloat(s[key] ?? "");
  return Number.isFinite(n) && n >= 0 ? n : def;
};

export function plans(s: PlatformSettings): Record<PlanKey, Plan> {
  const out = {} as Record<PlanKey, Plan>;
  for (const k of PLAN_KEYS) {
    const d = DEFAULTS[k];
    out[k] = {
      ...d,
      price: Math.round(f(s, `plan_${k}_price`, d.price)),
      orders: Math.round(f(s, `plan_${k}_orders`, d.orders)),
      extra: f(s, `plan_${k}_extra`, d.extra),
      staff: Math.round(f(s, `plan_${k}_staff`, d.staff)),
      storage: Math.round(f(s, `plan_${k}_storage`, d.storage)),
    };
  }
  return out;
}

export const planOf = (s: PlatformSettings, key: string | null | undefined): Plan => plans(s)[isPlan(key) ? key : "free"];

const ts = (v: string | null | undefined) => (v ? new Date(v.replace(" ", "T") + "Z").getTime() : NaN);

/** এই দোকান এখনো আগের দামে আছে কি না (নতুন দামের আগে খোলা, আর ৩০ দিনের সময় শেষ হয়নি) */
export function onOldPrices(s: PlatformSettings, shopCreatedAt: string | null | undefined, now = Date.now()): boolean {
  const from = ts(s.new_prices_from), until = ts(s.old_prices_until), created = ts(shopCreatedAt);
  return Number.isFinite(from) && Number.isFinite(until) && Number.isFinite(created) && created < from && now < until;
}

/** দোকানের জন্য প্রযোজ্য প্ল্যানগুলো (আগের দামের দোকানে আগের দাম) */
export function plansForShop(s: PlatformSettings, shopCreatedAt: string | null | undefined, now = Date.now()): Record<PlanKey, Plan> {
  return onOldPrices(s, shopCreatedAt, now) ? LEGACY : plans(s);
}
export const planForShop = (s: PlatformSettings, shopCreatedAt: string | null | undefined, key: string | null | undefined, now = Date.now()): Plan =>
  plansForShop(s, shopCreatedAt, now)[isPlan(key) ? key : "free"];

/** এক বিলে কত টাকা (মাসিক দাম × মাস, ছাড়সহ) */
export function cyclePrice(price: number, months: number): number {
  if (months === 12) return Math.round(price * 12 * (1 - YEARLY_OFF));
  if (months === 6) return Math.round(price * 6 * 0.9);
  return price * Math.max(1, months);
}

/** সীমার বেশি অর্ডারের চার্জ (উপরের পূর্ণ টাকায়) */
export function overageCharge(plan: Plan, orders: number): number {
  const over = Math.max(0, orders - plan.orders);
  return Math.max(0, Math.ceil(Math.round(over * plan.extra * 100) / 100));
}

/** প্ল্যানের বাইরের স্টাফ */
export const extraStaff = (plan: Plan, staffCount: number) => Math.max(0, staffCount - plan.staff);

/** মাসে এত অর্ডারে কোন প্ল্যান সবচেয়ে সস্তা (দোকানদারকে পরামর্শ দিতে) */
export function cheapestFor(s: PlatformSettings | Record<PlanKey, Plan>, orders: number): { plan: Plan; cost: number } {
  let best: { plan: Plan; cost: number } | null = null;
  const all = "free" in s && typeof (s as Record<PlanKey, Plan>).free === "object" ? (s as Record<PlanKey, Plan>) : plans(s as PlatformSettings);
  for (const p of Object.values(all)) {
    if (p.key === "free") continue;
    const cost = p.price + overageCharge(p, orders);
    if (!best || cost < best.cost) best = { plan: p, cost };
  }
  return best!;
}

/** ছবির জায়গা লেখায়: ৫০ MB, ১ GB */
export function storageLabel(mb: number): string {
  const bn = (n: number) => n.toLocaleString("bn-BD");
  return mb >= 1024 ? `${bn(Math.round((mb / 1024) * 10) / 10)} GB` : `${bn(mb)} MB`;
}
