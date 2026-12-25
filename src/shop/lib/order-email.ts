/**
 * নতুন অর্ডারের খবর দোকানদারের ইমেইলে — সেটিংসের "order_email" (কমা দিয়ে ৩টা পর্যন্ত ঠিকানা)।
 * ঠিকানা না থাকলে বা EMAIL binding না থাকলে কিছুই হয় না। স্প্যাম ফিল্টারে আটকানো অর্ডারে যায় না
 * (announce থেকে ডাকা হয়, যেটা অর্ডার "নতুন" তালিকায় এলে চলে)।
 */
import { emailFrom, emailSafeName } from "../../platform/verify";
import { platformSettings } from "../../platform/billing";
import type { Settings } from "./settings";
import type { WorkerEnv } from "../../worker-env";
import type { CourierSummary, Own } from "./fraud";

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
  /** কুরিয়ার রেকর্ড: খোঁজার ফল, ভুল হলে {error}, চাবি না থাকলে "off" */
  courier?: CourierSummary | { error: string } | "off" | null;
  /** এই দোকানে এই নম্বরের আগের অর্ডার */
  own?: Own | null;
};

const tk = (n: number) => "৳" + n.toLocaleString("en-IN");
const esc = (x: string) => x.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
const FONT = "'Hind Siliguri','Noto Sans Bengali','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const C = { ink: "#1f2937", mute: "#6b7280", line: "#eef0f3", bg: "#f3f4f6", brand: "#0f766e", brandDark: "#0b3b37", soft: "#ecfdf5", call: "#2563eb", wa: "#16a34a" };
const bdPhone = (p: string) => p.replace(/[^\d+]/g, "");
const waNum = (p: string) => "88" + p.replace(/\D/g, "").replace(/^88/, "");

/** কুরিয়ার রেকর্ড → রং, লেবেল, এক লাইনের হিসাব */
function courierView(c: OrderMailInfo["courier"]): { color: string; bg: string; label: string; line: string; rows: [string, string][] } {
  if (c === "off") return { color: "#6b7280", bg: "#f3f4f6", label: "চালু নেই", line: "কুরিয়ার রেকর্ড দেখতে প্যানেলে কুরিয়ারের API চাবি বসান।", rows: [] };
  if (!c || "error" in c) return { color: "#6b7280", bg: "#f3f4f6", label: "পাওয়া যায়নি", line: "এবার রেকর্ড আনা যায়নি — প্যানেলে অর্ডারের পাতায় আবার দেখুন।", rows: [] };
  if (!c.total) return { color: "#2563eb", bg: "#eff6ff", label: "নতুন ক্রেতা", line: "কুরিয়ারে এই নম্বরে আগে কোনো পার্সেল নেই।", rows: [] };
  const pct = c.ratio ?? Math.round((c.success / c.total) * 100);
  const v = pct >= 80 ? { color: "#15803d", bg: "#ecfdf5", label: "ভালো ক্রেতা" } : pct >= 50 ? { color: "#b45309", bg: "#fffbeb", label: "সতর্ক থাকুন" } : { color: "#b91c1c", bg: "#fef2f2", label: "ঝুঁকি বেশি" };
  const rows = (c.couriers ?? []).filter((x) => x.total > 0).slice(0, 4).map((x) => [x.name, `${x.success}/${x.total} সফল`] as [string, string]);
  return { ...v, line: `${c.approx ? "প্রায় " : ""}${c.total}টা পার্সেল · ${c.success}টা নিয়েছে · ${c.cancelled}টা ফেরত — সফলতা ${pct}%`, rows };
}

/** নতুন অর্ডারের ইমেইল — দোকানদারের জন্য, পরিষ্কার সারিতে: অর্ডার, ক্রেতা, কুরিয়ার রেকর্ড, পণ্য, হিসাব, বোতাম */
export function orderMail(shopName: string, o: OrderMailInfo, supportPhone: string | undefined, siteUrl: string) {
  const items = o.items.map((i) => `${i.name}${i.variant ? ` (${i.variant})` : ""} × ${i.qty}`).join(", ");
  const tel = bdPhone(o.phone);
  const wa = `https://wa.me/${waNum(o.phone)}?text=${encodeURIComponent(`আসসালামু আলাইকুম ${o.name}, ${shopName} থেকে বলছি। আপনার অর্ডার ${o.orderNo} (মোট ${tk(o.total)}) কনফার্ম করতে যোগাযোগ করছি।`)}`;
  const cv = courierView(o.courier);
  // একই ধাঁচের সারি: বামে ধূসর লেবেল (নির্দিষ্ট চওড়া), ডানে মান
  const tr = (k: string, v: string, opt: { bold?: boolean; color?: string; html?: boolean } = {}) =>
    `<tr><td width="96" valign="top" style="padding:9px 0;font-size:13px;color:${C.mute};border-bottom:1px solid ${C.line};">${esc(k)}</td><td valign="top" style="padding:9px 0;font-size:15px;line-height:1.5;color:${opt.color ?? C.ink};font-weight:${opt.bold ? 700 : 500};border-bottom:1px solid ${C.line};">${opt.html ? v : esc(v)}</td></tr>`;
  const head = (t: string) => `<tr><td colspan="2" style="padding:20px 0 4px;font-size:12px;font-weight:700;color:${C.brand};letter-spacing:.6px;">${esc(t)}</td></tr>`;
  const money = (k: string, v: string, big = false) =>
    `<tr><td style="padding:${big ? "10px 0 0" : "5px 0"};font-size:${big ? 15 : 14}px;color:${big ? C.ink : C.mute};font-weight:${big ? 700 : 500};${big ? `border-top:1px solid ${C.line};` : ""}">${esc(k)}</td><td align="right" style="padding:${big ? "10px 0 0" : "5px 0"};font-size:${big ? 20 : 14}px;font-weight:700;color:${big ? C.brand : C.ink};white-space:nowrap;${big ? `border-top:1px solid ${C.line};` : ""}">${esc(v)}</td></tr>`;
  const btn = (href: string, bg: string, label: string) =>
    `<a href="${esc(href)}" style="display:block;background:${bg};color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;line-height:46px;border-radius:10px;text-align:center;">${label}</a>`;
  const own = o.own && (o.own.delivered + o.own.returned + o.own.cancelled + o.own.fake) > 0
    ? `আগে ${o.own.delivered}টা ডেলিভারি${o.own.returned ? `, ${o.own.returned}টা ফেরত` : ""}${o.own.cancelled ? `, ${o.own.cancelled}টা বাতিল` : ""}` : "প্রথম অর্ডার";
  const itemRows = o.items.map((i) =>
    `<tr><td style="padding:9px 0;border-bottom:1px solid ${C.line};font-size:15px;line-height:1.45;color:${C.ink};font-weight:600;">${esc(i.name)}<div style="font-size:13px;color:${C.mute};font-weight:500;">${i.variant ? `${esc(i.variant)} · ` : ""}${i.qty}টা</div></td><td align="right" valign="top" style="padding:9px 0;border-bottom:1px solid ${C.line};font-size:15px;font-weight:700;color:${C.ink};white-space:nowrap;">${tk(i.price * i.qty)}</td></tr>`).join("");
  const html = `<!DOCTYPE html>
<html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>নতুন অর্ডার ${esc(o.orderNo)}</title>
<style>@media only screen and (max-width:620px){.w{padding:8px 4px !important}.p{padding:18px 16px !important}.col{display:block !important;width:100% !important;padding:0 0 8px !important}}</style></head>
<body style="margin:0;padding:0;background:${C.bg};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(o.name)} · ${esc(o.phone)} · ${tk(o.total)} · কুরিয়ার: ${esc(cv.label)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.bg};font-family:${FONT};">
<tr><td align="center" class="w" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:540px;background:#ffffff;border-radius:16px;border-top:5px solid ${C.brand};">
<tr><td class="p" style="padding:22px 24px 24px;">

  <!-- শিরোনাম: বামে অর্ডার, ডানে মোট -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="top"><div style="font-size:13px;color:${C.mute};">${esc(shopName)}</div><div style="font-size:21px;font-weight:800;color:${C.ink};margin-top:2px;">নতুন অর্ডার</div><div style="font-size:14px;color:${C.mute};margin-top:2px;">${esc(o.orderNo)}</div></td>
    <td valign="top" align="right"><div style="font-size:12px;color:${C.mute};">মোট (ক্যাশ অন ডেলিভারি)</div><div style="font-size:28px;font-weight:800;color:${C.brand};line-height:1.2;margin-top:2px;white-space:nowrap;">${tk(o.total)}</div></td>
  </tr></table>

  <!-- ক্রেতা আর কুরিয়ার রেকর্ড -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    ${head("ক্রেতা")}
    ${tr("নাম", o.name, { bold: true })}
    ${tr("মোবাইল", `<a href="tel:${esc(tel)}" style="color:${C.brand};text-decoration:none;font-weight:700;">${esc(o.phone)}</a>`, { html: true })}
    ${tr("ঠিকানা", o.address)}
    ${tr("এলাকা", o.area)}
    ${tr("এই দোকানে", own)}
    ${o.note ? tr("নোট", o.note, { color: "#92400e" }) : ""}
    ${head("কুরিয়ার রেকর্ড")}
    <tr><td colspan="2" style="padding:8px 0 4px;">
      <div style="background:${cv.bg};border-radius:10px;padding:10px 12px;">
        <span style="display:inline-block;background:${cv.color};color:#ffffff;font-size:12px;font-weight:700;border-radius:999px;padding:2px 10px;">${esc(cv.label)}</span>
        <div style="font-size:14px;color:${C.ink};margin-top:6px;line-height:1.5;">${esc(cv.line)}</div>
        ${cv.rows.map(([n, v]) => `<div style="font-size:13px;color:${C.mute};margin-top:2px;">${esc(n)}: <b style="color:${C.ink};">${esc(v)}</b></div>`).join("")}
      </div>
    </td></tr>
  </table>

  <!-- কল আর WhatsApp -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;"><tr>
    <td class="col" width="50%" style="padding-right:5px;">${btn("tel:" + tel, C.call, "📞 কল করুন")}</td>
    <td class="col" width="50%" style="padding-left:5px;">${btn(wa, C.wa, "💬 WhatsApp")}</td>
  </tr></table>

  <!-- পণ্য আর হিসাব -->
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td colspan="2" style="padding:20px 0 4px;font-size:12px;font-weight:700;color:${C.brand};letter-spacing:.6px;">পণ্য</td></tr>
    ${itemRows}
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px;">
    ${o.subtotal !== undefined ? money("পণ্যের দাম", tk(o.subtotal)) : ""}
    ${o.delivery !== undefined ? money("ডেলিভারি চার্জ", tk(o.delivery)) : ""}
    ${o.discount ? money("ছাড়", "-" + tk(o.discount)) : ""}
    ${money("ক্রেতার কাছ থেকে নিতে হবে", tk(o.total), true)}
  </table>

  <div style="margin-top:20px;">${btn(o.adminUrl, C.ink, "প্যানেলে অর্ডার দেখুন ও কনফার্ম করুন →")}</div>
</td></tr></table>

<div style="max-width:540px;font-size:12px;color:${C.mute};text-align:center;line-height:1.6;padding:14px 10px 0;font-family:${FONT};">
  ইমেইল বন্ধ করতে প্যানেলের সেটিংস থেকে "নতুন অর্ডারের ইমেইল" ঠিকানা মুছে দিন।<br>
  ${supportPhone ? `সাহায্য: <a href="tel:${esc(supportPhone)}" style="color:${C.brand};text-decoration:none;font-weight:700;">${esc(supportPhone)}</a> · ` : ""}<a href="${esc(siteUrl)}" style="color:${C.mute};text-decoration:none;">Powered by <b style="color:${C.ink};">Sell<span style="color:#ea580c;">x</span>BD</b></a>
</div>
</td></tr></table>
</body></html>`;
  const text = [
    `নতুন অর্ডার ${o.orderNo} — ${shopName}`,
    `মোট: ${tk(o.total)} (ক্যাশ অন ডেলিভারি)`,
    `ক্রেতা: ${o.name}`, `মোবাইল: ${o.phone}`, `ঠিকানা: ${o.address} (${o.area})`,
    `কুরিয়ার রেকর্ড: ${cv.label} — ${cv.line}`,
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
