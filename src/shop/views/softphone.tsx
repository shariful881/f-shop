/** প্যানেলের ফোন: কল চলার সময় "বিস্তারিত" পপআপ — নম্বরের ক্রেতা, অর্ডার, কল আর SMS-এর ইতিহাস */
import { bn, dhakaTime, taka } from "../lib/format";
import { STATUS_LABEL, type OrderStatus } from "../lib/orders";
import { RESULT_LABEL } from "../lib/autocall";
import { PHONE_RESULT, type Lookup } from "../lib/softphone";

const KIND: Record<string, string> = { out: "↗ প্যানেল থেকে কল", in: "↙ আসা কল", auto: "🤖 অটো কল" };
const SMS_EVENT: Record<string, string> = { confirmed: "কনফার্ম", shipped: "শিপড", test: "টেস্ট" };

export const PhoneLookupView = ({ l }: { l: Lookup }) => (
  <div class="ph-look">
    <div class="ph-look-head">
      <div>
        <strong>{l.name ?? "নতুন নম্বর"}</strong>
        <div class="muted small">{l.number}{l.address ? ` · ${l.address}` : ""}</div>
      </div>
      <div class="ph-look-stats">
        <span><b>{bn(l.stats.total)}</b> অর্ডার</span>
        <span class="good"><b>{bn(l.stats.delivered)}</b> ডেলিভারি</span>
        <span class="bad"><b>{bn(l.stats.cancelled)}</b> বাতিল/ফেরত</span>
      </div>
    </div>

    <h4>অর্ডার</h4>
    {!l.orders.length ? <p class="muted small">এই নম্বর থেকে কোনো অর্ডার নেই।</p> : (
      <ul class="ph-look-list">
        {l.orders.map((o) => (
          <li>
            <a href={`/admin/orders/${o.id}`} target="_blank" rel="noopener"><b>{o.order_no}</b></a>
            <span class={`status status-${o.status}`}>{STATUS_LABEL[o.status as OrderStatus] ?? o.status}</span>
            {o.outcome && <span class={`pill ${o.outcome === "delivered" ? "pill-ok" : "pill-bad"}`}>{o.outcome === "delivered" ? "ডেলিভারি হয়েছে" : "ফেরত এসেছে"}</span>}
            <span>{taka(o.total)}</span>
            <small class="muted">{dhakaTime(o.created_at)}</small>
            {o.items && <small class="ph-look-items">{o.items}</small>}
          </li>
        ))}
      </ul>
    )}

    <h4>কলের ইতিহাস</h4>
    {!l.calls.length ? <p class="muted small">আগে কোনো কল নেই।</p> : (
      <ul class="ph-look-list">
        {l.calls.map((x) => (
          <li>
            <span>{KIND[x.kind] ?? x.kind}</span>
            <span class="pill">{(x.kind === "auto" ? RESULT_LABEL[x.result ?? ""] : PHONE_RESULT[x.result ?? ""]) ?? x.result}</span>
            {x.duration > 0 && <small>{bn(x.duration)} সে.</small>}
            {x.by && <small class="muted">{x.by}</small>}
            <small class="muted">{dhakaTime(x.at)}</small>
          </li>
        ))}
      </ul>
    )}

    <h4>SMS</h4>
    {!l.sms.length ? <p class="muted small">কোনো SMS যায়নি।</p> : (
      <ul class="ph-look-list">
        {l.sms.map((m) => (
          <li>
            <small class="muted">{dhakaTime(m.at)} · {SMS_EVENT[m.event] ?? m.event}</small>
            <span class={`pill ${m.status === "sent" ? "pill-ok" : m.status === "failed" ? "pill-bad" : ""}`}>{m.status === "sent" ? "গেছে" : m.status === "failed" ? "যায়নি" : m.status}</span>
            <small class="ph-look-items">{m.message}</small>
          </li>
        ))}
      </ul>
    )}
  </div>
);
