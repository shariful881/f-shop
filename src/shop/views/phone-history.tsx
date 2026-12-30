import { Icon } from "./icons";
import { agoBn, bn, dhakaTime, enNum, imageUrl, taka } from "../lib/format";
import { COURIER_NAME, type CourierKey } from "../lib/courier";
import { areaLabel, STATUS_LABEL, type OrderStatus } from "../lib/orders";

/** অর্ডার তালিকায় নম্বরের পাশের ব্যাজের জন্য — এই দোকানে একই নম্বরের অর্ডার */
export type PhoneStat = { n: number; good: number; bad: number; fresh: number; ret?: number; units?: number; spent?: number };

/** নম্বরের নিচের ব্যাজ — চাপ না দিয়েই বোঝা যায় পুরনো ক্রেতা কিনা; চাপলে আগের সব অর্ডার */
export const PhoneHistoryBadge = ({ phone, orderId, st }: { phone: string; orderId: number; st?: PhoneStat }) => {
  if (!st || st.n < 2) return null;
  const ret = st.ret ?? 0;
  const tone = st.good > 0 ? (st.bad > 0 || ret > 0 ? "warn" : "good") : st.bad > 0 ? "bad" : "plain";
  const tip = `${bn(st.n)}টা অর্ডার · ${bn(st.good)}টা কনফার্ম/শিপড · ${bn(ret)}টা ফেরত · ${bn(st.bad)}টা বাতিল/ফেক — চাপলে আগের সব অর্ডার`;
  return (
    <button type="button" class={`ph-badge ph-${tone}`} data-ph-open={phone} data-ph-order={String(orderId)} title={tip}>
      <Icon name="history" size="sm" />
      {st.good > 0
        ? <span>পুরনো ক্রেতা · <b>{bn(st.good)} বার</b> কেনা{(st.units ?? 0) > 0 && <> · {bn(st.units!)}টা পণ্য</>}</span>
        : st.bad > 0 ? <span>আগে <b>{bn(st.bad)}টা</b> বাতিল/ফেক</span>
        : <span>আরও <b>{bn(st.n - 1)}টা</b> অর্ডার</span>}
      {st.good > 0 && ret > 0 && <em class="ph-badge-ret">{bn(ret)}টা ফেরত</em>}
      {st.good > 0 && st.bad > 0 && <em class="ph-badge-ret">{bn(st.bad)}টা বাতিল/ফেক</em>}
    </button>
  );
};

export type PhoneHistoryOrder = {
  id: number; order_no: string; status: OrderStatus; total: number; created_at: string; name: string;
  outcome?: string | null; delivery_charge?: number; discount?: number; address?: string; area?: string;
  courier?: string | null; consignment_id?: string | null;
  items: { product_name: string; variant_label: string | null; qty: number; price?: number; image?: string | null }[];
};

/** শুধু তারিখ (ঢাকা) — 12/12/2026 */
const dhakaDate = (utc: string) => dhakaTime(utc).split(",")[0];

const good = (o: PhoneHistoryOrder) => (o.status === "confirmed" || o.status === "shipped") && o.outcome !== "returned";

/** ব্যাজে চাপলে: ক্রেতার পরিচয়, সারাংশ, আর আগের প্রতিটা অর্ডার — পণ্য (ছবি, দাম × পরিমাণ), তারিখ, টাকা, কুরিয়ার */
export const PhoneHistory = (p: { oneArea?: boolean; phone: string; current?: number; orders: PhoneHistoryOrder[]; total: number; more: boolean }) => {
  const ok = p.orders.filter(good);
  const ret = p.orders.filter((o) => o.outcome === "returned");
  const bad = p.orders.filter((o) => o.status === "cancelled" || o.status === "fake");
  const spent = ok.reduce((s, o) => s + o.total, 0);
  const units = ok.reduce((s, o) => s + o.items.reduce((t, i) => t + (i.qty || 1), 0), 0);
  const latest = p.orders[0];
  const first = p.orders[p.orders.length - 1];
  const named = p.orders.find((o) => o.name && !/^[\d\s+০-৯-]*$/.test(o.name));
  const kind = ok.length > 0 && !ret.length && !bad.length ? ["good", "পুরনো ভালো ক্রেতা"]
    : ok.length > 0 ? ["mixed", "পুরনো ক্রেতা — সাবধানে"]
    : bad.length ? ["bad", "আগে বাতিল/ফেক আছে"] : ["new", "এখনো কিছু নেয়নি"];
  return (
    <div class="ph">
      <div class="ph-who">
        <span class="ph-ava">{(named?.name || "?").trim().charAt(0).toUpperCase()}</span>
        <div class="ph-who-t">
          <b>{named?.name || "নাম দেয়নি"}</b>
          <small>{enNum(p.phone)}</small>
          {first && <small>প্রথম অর্ডার {dhakaDate(first.created_at)}{latest && latest !== first && <> · শেষ অর্ডার {agoBn(latest.created_at)}</>}</small>}
        </div>
        <span class={`ph-kind ph-kind-${kind[0]}`}>{kind[1]}</span>
      </div>
      <div class="ph-sum">
        <div><small>মোট অর্ডার</small><b>{bn(p.total)}</b></div>
        <div class="ok"><small>হাতে পেয়েছে</small><b>{bn(ok.length)}</b></div>
        <div class={ret.length ? "bad" : ""}><small>ফেরত</small><b>{bn(ret.length)}</b></div>
        <div class={bad.length ? "bad" : ""}><small>বাতিল/ফেক</small><b>{bn(bad.length)}</b></div>
        <div><small>মোট পণ্য নিয়েছে</small><b>{bn(units)}টা</b></div>
        <div class="ok"><small>মোট কেনা</small><b>{taka(spent)}</b></div>
      </div>
      {p.more && <p class="muted small">সর্বশেষ {bn(p.orders.length)}টা দেখানো হচ্ছে (হিসাবও এগুলোর)।</p>}
      <ol class="ph-list">
        {p.orders.map((o) => {
          const sub = o.items.reduce((t, i) => t + (i.price ?? 0) * (i.qty || 1), 0);
          return (
            <li class={`${o.id === p.current ? "is-cur" : ""} ph-o-${good(o) ? "ok" : o.outcome === "returned" || o.status === "cancelled" || o.status === "fake" ? "bad" : "new"}`}>
              <div class="ph-top">
                <a href={`/admin/orders/${o.id}`} class="ph-no">{o.order_no}</a>
                {o.id === p.current && <span class="ph-here">এই অর্ডার</span>}
                <span class={`status status-${o.status}`}>{STATUS_LABEL[o.status]}</span>
                {o.outcome === "delivered" && <span class="pill pill-ok">ডেলিভারি হয়েছে</span>}
                {o.outcome === "returned" && <span class="pill pill-bad">ফেরত</span>}
              </div>
              <div class="ph-date"><Icon name="clock" size="sm" /> {dhakaTime(o.created_at)} <span class="muted">· {agoBn(o.created_at)}</span></div>
              <ul class="ph-items">
                {o.items.map((i) => (
                  <li>
                    <span class="ph-img">{i.image ? <img src={imageUrl(i.image)} alt="" width="40" height="40" loading="lazy" /> : <Icon name="package" size="sm" />}</span>
                    <span class="ph-iname">{i.product_name}{i.variant_label && <small> ({i.variant_label})</small>}</span>
                    {i.price != null && <span class="ph-iq">{bn(i.qty || 1)} × {taka(i.price)}</span>}
                    {i.price != null && <b class="ph-ilt">{taka(i.price * (i.qty || 1))}</b>}
                  </li>
                ))}
              </ul>
              <div class="ph-foot">
                <span class="ph-money">
                  {sub > 0 && <>পণ্য {taka(sub)}</>}
                  {(o.delivery_charge ?? 0) > 0 && <> · ডেলিভারি {taka(o.delivery_charge!)}</>}
                  {(o.discount ?? 0) > 0 && <> · ছাড় {taka(o.discount!)}</>}
                </span>
                <b class="ph-total">মোট {taka(o.total)}</b>
              </div>
              {(o.address || o.consignment_id) && (
                <div class="ph-meta">
                  {o.address && <span title={o.address}><Icon name="map-pin" size="sm" /> {o.address}{o.area ? ` · ${areaLabel(o.area === "outside" ? "outside" : "inside", p.oneArea)}` : ""}</span>}
                  {o.consignment_id && <span><Icon name="truck" size="sm" /> {COURIER_NAME[o.courier as CourierKey] ?? o.courier}: {o.consignment_id}</span>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p class="ph-all"><a href={`/admin/orders?q=${encodeURIComponent(p.phone)}`} class="btn btn-outline btn-sm">এই নম্বরের সব অর্ডার তালিকায় দেখুন →</a></p>
    </div>
  );
};

export const PhoneHistoryDialog = () => (
  <dialog id="ph-dlg" class="fr-dlg ph-dlg" aria-labelledby="ph-dlg-title">
    <div class="fr-dlg-head">
      <div><strong id="ph-dlg-title">ক্রেতার আগের অর্ডার</strong><br /><small class="muted">মোবাইল <code data-ph-title></code></small></div>
      <button type="button" class="fr-x" data-ph-close aria-label="বন্ধ"><Icon name="x" /></button>
    </div>
    <div class="fr-dlg-body" data-ph-body><p class="muted center">লোড হচ্ছে…</p></div>
  </dialog>
);
