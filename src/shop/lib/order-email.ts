/**
 * নতুন অর্ডারের খবর দোকানদারের ইমেইলে — সেটিংসের "order_email" (কমা দিয়ে ৩টা পর্যন্ত ঠিকানা)।
 * ঠিকানা না থাকলে বা EMAIL binding না থাকলে কিছুই হয় না। স্প্যাম ফিল্টারে আটকানো অর্ডারে যায় না
 * (announce থেকে ডাকা হয়, যেটা অর্ডার "নতুন" তালিকায় এলে চলে)।
 */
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
  subtotal?: number; delivery?: number; discount?: number;
};

const tk = (n: number) => "৳" + n.toLocaleString("en-IN");
const esc = (x: string) => x.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
const FONT = "'Hind Siliguri','Noto Sans Bengali','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const C = { ink: "#1f2937", mute: "#6b7280", line: "#eceff3", bg: "#f3f4f6", brand: "#0f766e", brandDark: "#0b3b37", soft: "#ecfdf5", call: "#2563eb", wa: "#16a34a" };
const bdPhone = (p: string) => p.replace(/[^\d+]/g, "");
const waNum = (p: string) => "88" + p.replace(/\D/g, "").replace(/^88/, "");

/** নতুন অর্ডারের ইমেইল — দোকানদারের জন্য, মোবাইলে এক নজরে: মোট টাকা, ক্রেতাকে কল/WhatsApp, পণ্য, প্যানেলের বোতাম */
export function orderMail(shopName: string, o: OrderMailInfo, supportPhone: string | undefined, siteUrl: string) {
  const items = o.items.map((i) => `${i.name}${i.variant ? ` (${i.variant})` : ""} × ${i.qty}`).join(", ");
  const tel = bdPhone(o.phone);
  const wa = `https://wa.me/${waNum(o.phone)}?text=${encodeURIComponent(`আসসালামু আলাইকুম ${o.name}, ${shopName} থেকে বলছি। আপনার অর্ডার ${o.orderNo} (মোট ${tk(o.total)}) কনফার্ম করতে যোগাযোগ করছি।`)}`;
  const row = (k: string, v: string, strong = false) =>
    `<tr><td style="padding:6px 0;font-size:14px;color:${C.mute};">${esc(k)}</td><td align="right" style="padding:6px 0;font-size:${strong ? 17 : 14}px;color:${C.ink};font-weight:${strong ? 800 : 600};">${esc(v)}</td></tr>`;
  const itemRows = o.items.map((i) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid ${C.line};">
          <div style="font-size:15px;font-weight:700;color:${C.ink};line-height:1.4;">${esc(i.name)}</div>
          <div style="font-size:13px;color:${C.mute};margin-top:2px;">${i.variant ? `সাইজ/ধরন: <b style="color:${C.brand};">${esc(i.variant)}</b> · ` : ""}পরিমাণ: ${i.qty}</div>
        </td>
        <td align="right" style="padding:12px 0;border-bottom:1px solid ${C.line};font-size:15px;font-weight:700;color:${C.ink};white-space:nowrap;">${tk(i.price * i.qty)}</td>
      </tr>`).join("");
  const sums = [
    o.subtotal !== undefined ? row("পণ্যের দাম", tk(o.subtotal)) : "",
    o.delivery !== undefined ? row(`ডেলিভারি (${o.area})`, tk(o.delivery)) : "",
    o.discount ? row("ছাড়", "-" + tk(o.discount)) : "",
  ].join("");
  const btn = (href: string, bg: string, label: string) =>
    `<a href="${esc(href)}" style="display:block;background:${bg};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;line-height:46px;border-radius:12px;text-align:center;">${label}</a>`;
  const html = `<!DOCTYPE html>
<html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>নতুন অর্ডার ${esc(o.orderNo)}</title>
<style>@media only screen and (max-width:620px){.w{padding:10px 6px !important}.p{padding:18px 16px !important}.amt{font-size:34px !important}.col{display:block !important;width:100% !important;padding:0 0 8px !important}}</style></head>
<body style="margin:0;padding:0;background:${C.bg};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(o.name)} · ${esc(o.phone)} · ${tk(o.total)} — ${esc(items)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.bg};font-family:${FONT};">
<tr><td align="center" class="w" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">

  <!-- উপরের রঙিন অংশ: দোকানের নাম, অর্ডার নং, মোট টাকা -->
  <tr><td style="background:${C.brandDark};background-image:linear-gradient(135deg,${C.brandDark},${C.brand});border-radius:18px 18px 0 0;padding:22px 24px 24px;color:#ffffff;" class="p">
    <div style="font-size:13px;opacity:.85;letter-spacing:.3px;">${esc(shopName)}</div>
    <div style="font-size:14px;margin-top:10px;"><span style="display:inline-block;background:#facc15;color:#422006;font-weight:800;border-radius:999px;padding:3px 12px;">🛍️ নতুন অর্ডার</span> <span style="opacity:.9;font-weight:600;margin-left:6px;">${esc(o.orderNo)}</span></div>
    <div class="amt" style="font-size:40px;font-weight:800;line-height:1.1;margin-top:12px;">${tk(o.total)}</div>
    <div style="font-size:13px;opacity:.85;margin-top:4px;">ক্যাশ অন ডেলিভারি · ${esc(o.area)}</div>
  </td></tr>

  <tr><td style="background:#ffffff;border-radius:0 0 18px 18px;padding:22px 24px;" class="p">

    <!-- ক্রেতা -->
    <div style="font-size:12px;font-weight:700;color:${C.mute};letter-spacing:.5px;">ক্রেতা</div>
    <div style="font-size:19px;font-weight:800;color:${C.ink};margin-top:4px;">${esc(o.name)}</div>
    <div style="font-size:16px;font-weight:700;color:${C.brand};margin-top:2px;"><a href="tel:${esc(tel)}" style="color:${C.brand};text-decoration:none;">${esc(o.phone)}</a></div>
    <div style="font-size:14px;color:${C.ink};line-height:1.55;margin-top:6px;">📍 ${esc(o.address)}</div>
    ${o.note ? `<div style="font-size:13px;color:#92400e;background:#fffbeb;border-radius:10px;padding:8px 12px;margin-top:10px;">📝 নোট: ${esc(o.note)}</div>` : ""}

    <!-- কল আর WhatsApp -->
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;"><tr>
      <td class="col" width="50%" style="padding-right:6px;">${btn("tel:" + tel, C.call, "📞 ক্রেতাকে কল করুন")}</td>
      <td class="col" width="50%" style="padding-left:6px;">${btn(wa, C.wa, "💬 WhatsApp করুন")}</td>
    </tr></table>

    <!-- পণ্য -->
    <div style="font-size:12px;font-weight:700;color:${C.mute};letter-spacing:.5px;margin-top:22px;">পণ্য</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${itemRows}</table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;">${sums}
      <tr><td style="padding:10px 0 0;font-size:15px;font-weight:800;color:${C.ink};border-top:2px dashed ${C.line};">মোট (ক্রেতার কাছ থেকে নিতে হবে)</td><td align="right" style="padding:10px 0 0;font-size:20px;font-weight:800;color:${C.brand};border-top:2px dashed ${C.line};white-space:nowrap;">${tk(o.total)}</td></tr>
    </table>

    <!-- প্যানেল -->
    <div style="margin-top:22px;">${btn(o.adminUrl, C.ink, "প্যানেলে অর্ডার কনফার্ম করুন →")}</div>
    <div style="font-size:12px;color:${C.mute};text-align:center;margin-top:10px;line-height:1.5;">ক্রেতাকে কল করে নিশ্চিত হয়ে প্যানেল থেকে কনফার্ম করুন — তারপর কুরিয়ারে পাঠান।</div>
  </td></tr>

  <!-- নিচে -->
  <tr><td align="center" style="padding:16px 10px 4px;font-size:12px;color:${C.mute};line-height:1.6;">
    ইমেইল বন্ধ করতে প্যানেলের সেটিংস থেকে "নতুন অর্ডারের ইমেইল" ঠিকানা মুছে দিন।<br>
    ${supportPhone ? `সাহায্য: <a href="tel:${esc(supportPhone)}" style="color:${C.brand};text-decoration:none;font-weight:700;">${esc(supportPhone)}</a> · ` : ""}<a href="${esc(siteUrl)}" style="color:${C.mute};text-decoration:none;">Powered by <b style="color:${C.ink};">Sell<span style="color:#ea580c;">x</span>BD</b></a>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  const text = [
    `নতুন অর্ডার ${o.orderNo} — ${shopName}`,
    `মোট: ${tk(o.total)} (ক্যাশ অন ডেলিভারি)`,
    `ক্রেতা: ${o.name}`, `মোবাইল: ${o.phone}`, `ঠিকানা: ${o.address} (${o.area})`,
    `পণ্য: ${items}`, ...(o.note ? [`নোট: ${o.note}`] : []),
    "", `প্যানেলে দেখুন: ${o.adminUrl}`,
  ].join("\n");
  return { subject: `🛍️ নতুন অর্ডার ${o.orderNo} — ${o.name}, ${tk(o.total)}`, html, text };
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
