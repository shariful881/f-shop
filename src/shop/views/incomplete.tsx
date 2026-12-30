/**
 * অসম্পূর্ণ অর্ডার — ফর্মে নম্বর লিখে অর্ডার না করে চলে যাওয়া ক্রেতা।
 * এক ক্লিকে কল / WhatsApp, তারপর অর্ডারে রূপান্তর।
 */
import { bn, dhakaTime, taka } from "../lib/format";
import { GUARD_REASON_LABEL, type GuardReason } from "../lib/order-guard";
import { INCOMPLETE_TABS, whatsappLink, type IncompleteRow, type IncompleteTab } from "../lib/incomplete";
import type { Risk } from "../lib/fraud";
import type { Product } from "../lib/products";
import { areaLabel } from "../lib/orders";
import { Icon } from "./icons";
import { t, type Lang } from "../i18n";
import { EmptyState, PageHead } from "./ui";
import { RiskBadge } from "./admin";
import { CourierChip, FraudDialog } from "./fraud-report";
import type { CourierSummary } from "../lib/fraud";

type RiskRow = Risk & { shared?: number; courier?: number | null };

// কাস্টমারের কাছে যায় — ওয়েবসাইটের ভাষায়
const waText = (r: IncompleteRow, shop: string, lang: Lang) => t(waTextBn(r, shop), lang);
const waTextBn = (r: IncompleteRow, shop: string) =>
  `আসসালামু আলাইকুম${r.name ? ` ${r.name}` : ""}, আপনি ${shop}-এ ${r.product_names || "পণ্য"} অর্ডার করতে চেয়েছিলেন। অর্ডারটা কি কনফার্ম করে দেব?`;

export const IncompletePage = (p: { oneArea?: boolean; rows: IncompleteRow[]; status: IncompleteTab; counts: Record<string, number>; shopName: string; risk: Record<string, RiskRow>; courier?: Record<string, CourierSummary>; crReady?: boolean; capture: boolean; lang?: Lang }) => (
  <>
    <PageHead
      title="অসম্পূর্ণ অর্ডার"
      desc="যারা অর্ডার ফর্মে মোবাইল নম্বর লিখেছে কিন্তু অর্ডার করেনি, আর যাদের অর্ডার অর্ডার সুরক্ষার নিয়মে আটকেছে (কারণসহ)। ফোন বা WhatsApp করে অর্ডারটা নিয়ে নিন — অনেক বিক্রি এখান থেকেই ফেরে।"
    />
    {!p.capture && <div class="alert alert-error">অসম্পূর্ণ অর্ডার ধরা বন্ধ আছে। <a href="/admin/settings/checkout">অর্ডার ফর্মের সেটিংসে</a> চালু করুন।</div>}
    <div class="tabs">
      {(Object.keys(INCOMPLETE_TABS) as IncompleteTab[]).map((k) => (
        <a href={`/admin/incomplete?status=${k}`} class={p.status === k ? "tab active" : "tab"}>{INCOMPLETE_TABS[k]} <span class="tab-count">{bn(p.counts[k] ?? 0)}</span></a>
      ))}
    </div>
    {p.rows.length === 0 ? (
      <div class="sa-card"><EmptyState icon="hourglass" title="এই তালিকায় কেউ নেই"
        text={p.status === "open" ? "কেউ নম্বর লিখে অর্ডার না করে চলে গেলে এখানে দেখাবে। ক্রেতা নিজে পরে অর্ডার করলে নিজে থেকেই সরে যায়।" : "এখানে এখনো কিছু নেই।"} /></div>
    ) : (
      <div class="table-wrap">
        <table class="table incomplete-table">
          <thead><tr><th>ক্রেতা</th><th>পণ্য</th><th>কখন</th><th></th></tr></thead>
          <tbody>
            {p.rows.map((r) => (
              <tr>
                <td>
                  {r.block_reason && <span class="inc-block" title="ক্রেতা অর্ডার জমা দিয়েছিল, কিন্তু অর্ডার সুরক্ষার নিয়মে আটকেছে"><Icon name="shield-alert" size="sm" /> আটকানো: {GUARD_REASON_LABEL[r.block_reason as GuardReason] ?? r.block_reason}</span>}
                  <strong>{r.name || "নাম লেখেনি"}</strong><br />
                  <a href={`tel:${r.phone}`}>{r.phone}</a> <RiskBadge r={p.risk[r.phone]} />
                  {r.address && <><br /><small class="muted">{r.address}{r.area === "inside" || r.area === "outside" ? ` · ${areaLabel(r.area, p.oneArea)}` : ""}</small></>}
                  {r.status !== "converted" && <div><CourierChip phone={r.phone} sum={p.courier?.[r.phone]} ready={!!p.crReady} auto /></div>}
                </td>
                <td>{r.product_names || "—"}<br /><small class="muted">{taka(r.subtotal)}{r.source === "cart" ? " · কার্ট থেকে" : ""}</small></td>
                <td><small>{dhakaTime(r.updated_at)}</small></td>
                <td><div class="row-actions">
                  {r.status === "converted" ? (
                    r.order_id ? <a href={`/admin/orders/${r.order_id}`} class="btn btn-outline btn-sm">{r.order_no || "অর্ডার"} দেখুন</a> : <span class="muted">অর্ডার হয়েছে</span>
                  ) : (
                    <>
                      <a href={`tel:${r.phone}`} class="btn btn-outline btn-sm"><Icon name="phone" size="sm" /> কল</a>
                      <a href={whatsappLink(r.phone, waText(r, p.shopName, p.lang ?? "bn"))} target="_blank" rel="noopener" class="btn btn-outline btn-sm"><Icon name="message-circle" size="sm" /> WhatsApp</a>
                      <a href={`/admin/incomplete/${r.id}`} class="btn btn-primary btn-sm"><Icon name="check" size="sm" /> অর্ডার বানান</a>
                      {r.status === "open" && (
                        <form method="post" action={`/admin/incomplete/${r.id}/status`} class="inline"><input type="hidden" name="status" value="called" /><button class="btn-link">কল করেছি</button></form>
                      )}
                      {r.status !== "dismissed" ? (
                        <form method="post" action={`/admin/incomplete/${r.id}/status`} class="inline"><input type="hidden" name="status" value="dismissed" /><button class="btn-link">বাদ দিন</button></form>
                      ) : (
                        <form method="post" action={`/admin/incomplete/${r.id}/status`} class="inline"><input type="hidden" name="status" value="open" /><button class="btn-link">ফিরিয়ে আনুন</button></form>
                      )}
                    </>
                  )}
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
    <p class="muted small">তালিকা {bn(30)} দিন পর নিজে থেকে মুছে যায়। ক্রেতা ফর্মে যা লিখেছে শুধু সেটুকুই রাখা হয়।</p>
    <FraudDialog />
  </>
);
