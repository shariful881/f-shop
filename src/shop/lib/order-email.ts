/**
 * নতুন অর্ডারের খবর দোকানদারের ইমেইলে — সেটিংসের "order_email" (কমা দিয়ে ৩টা পর্যন্ত ঠিকানা)।
 * ঠিকানা না থাকলে বা EMAIL binding না থাকলে কিছুই হয় না। স্প্যাম ফিল্টারে আটকানো অর্ডারে যায় না
 * (announce থেকে ডাকা হয়, যেটা অর্ডার "নতুন" তালিকায় এলে চলে)।
 */
import { emailHtml, emailText, type EmailParts } from "../../platform/email-template";
import { emailFrom, emailSafeName } from "../../platform/verify";
import { platformSettings } from "../../platform/billing";
import type { Settings } from "./settings";
import type { WorkerEnv } from "../../worker-env";

const EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/i;

/** "a@x.com, b@y.com" → বৈধ ঠিকানা (৩টা পর্যন্ত, একই ঠিকানা একবার) */
export function orderEmailTargets(raw: string | undefined): string[] {
  const out: string[] = [];
  for (const p of (raw || "").split(/[,;\s]+/)) {
    const e = p.trim().toLowerCase();
    if (e && EMAIL_RE.test(e) && !out.includes(e)) out.push(e);
    if (out.length >= 3) break;
  }
  return out;
}

export type OrderMailInfo = {
  orderNo: string; name: string; phone: string; address: string; area: string;
  items: { name: string; variant?: string | null; qty: number; price: number }[];
  total: number; note?: string | null; adminUrl: string;
};

const tk = (n: number) => "৳" + n.toLocaleString("en-IN");

export function orderMail(shopName: string, o: OrderMailInfo, supportPhone: string | undefined, siteUrl: string) {
  const items = o.items.map((i) => `${i.name}${i.variant ? ` (${i.variant})` : ""} × ${i.qty}`).join(", ");
  const parts: EmailParts = {
    lang: "bn",
    preheader: `${o.name} · ${o.phone} · ${tk(o.total)}`,
    title: `নতুন অর্ডার ${o.orderNo}`,
    badge: "নতুন অর্ডার",
    greeting: `${shopName}-এ একটা নতুন অর্ডার এসেছে।`,
    intro: "ক্রেতাকে কল করে অর্ডারটি কনফার্ম করুন। পুরো বিবরণ আর কনফার্মের বোতাম প্যানেলে আছে।",
    facts: [
      ["অর্ডার নং", o.orderNo],
      ["ক্রেতা", o.name],
      ["মোবাইল", o.phone],
      ["ঠিকানা", o.address],
      ["এলাকা", o.area],
      ["পণ্য", items],
      ["মোট", tk(o.total)],
      ...(o.note ? [["নোট", o.note] as [string, string]] : []),
    ],
    button: { label: "প্যানেলে অর্ডার দেখুন", url: o.adminUrl },
    safety: "এই ইমেইল আপনার দোকানের সেটিংসে দেওয়া ঠিকানায় পাঠানো হয়েছে। বন্ধ করতে সেটিংস থেকে ঠিকানা মুছে দিন।",
    supportPhone, siteUrl,
  };
  return { subject: `নতুন অর্ডার ${o.orderNo} — ${o.name}, ${tk(o.total)}`, html: emailHtml(parts), text: emailText(parts, parts.intro) };
}

export async function sendOrderEmail(env: Pick<WorkerEnv, "EMAIL" | "PLATFORM_DB" | "PLATFORM_DOMAIN">, st: Settings, o: OrderMailInfo): Promise<boolean> {
  const to = orderEmailTargets(st.order_email);
  if (!to.length || !env.EMAIL || st.demo_mode === "1") return false;
  try {
    const ps = await platformSettings(env.PLATFORM_DB);
    const mail = orderMail(emailSafeName(st.site_name || ""), o, ps.support_phone || undefined, `https://${env.PLATFORM_DOMAIN}`);
    await env.EMAIL.send({ to, from: { email: emailFrom(env as WorkerEnv, ps), name: emailSafeName(st.site_name || "", "SellxBD") }, ...mail });
    return true;
  } catch (e) {
    console.error("order email", e);
    return false;
  }
}
