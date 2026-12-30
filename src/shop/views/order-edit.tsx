import { GUARD_REASON_LABEL, type GuardReason } from "../lib/order-guard";
import type { Order, OrderItem } from "../lib/orders";
import { AREA_LABEL } from "../lib/orders";
import { bn, imageUrl, taka } from "../lib/format";
import { Icon } from "./icons";
import { StatusBadge } from "./admin";
import type { ManualOption } from "./manual-order";

export const EDIT_ADD_ROWS = 5;

/** এডিট ফর্মের মান — ভুল হলে যা লেখা হয়েছিল তা নিয়েই ফর্ম আবার দেখায় */
export type OrderEditValues = {
  name: string; phone: string; address: string; area: string; note: string;
  delivery: string; discount: string;
  /** আগের লাইন: key (অর্ডারের আইটেম id, বা অসম্পূর্ণ অর্ডারে ক্রম) → পরিমাণ / সরানো */
  qty: Record<string, string>; remove: string[];
  add: { item: string; qty: string }[];
};

export const editValuesFrom = (o: Order, items: OrderItem[]): OrderEditValues => ({
  name: o.name, phone: o.phone, address: o.address, area: o.area, note: o.note ?? "",
  delivery: String(o.delivery_charge), discount: String(o.discount),
  qty: Object.fromEntries(items.map((i) => [String(i.id), String(i.qty || 1)])), remove: [], add: [],
});

/** ফর্মের আগের পণ্যের লাইন */
export type EditLineView = { key: string; name: string; label?: string | null; price: number; image?: string | null };

/** এডিট আর "অর্ডার বানান" দুই পাতার একই ফর্ম: আগের পণ্য (পরিমাণ/সরান), নতুন পণ্য, ক্রেতা, টাকা, মোট (admin.js [data-manual-order]) */
const OrderFormBody = (p: {
  lines: EditLineView[]; options: ManualOption[]; values: OrderEditValues; rates: { inside: number; outside: number; freeMin: number; one?: boolean };
  errors?: Record<string, string>; linesTitle: string; was?: number; phoneLocked?: boolean;
}) => {
  const v = p.values, e = p.errors ?? {};
  const addRows = Array.from({ length: EDIT_ADD_ROWS }, (_, i) => v.add[i] ?? { item: "", qty: "1" });
  return (
    <>
      <h3 class="mo-h"><Icon name="package" size="sm" /> {p.linesTitle}</h3>
      {p.lines.length > 0 ? (
        <div class="oe-items">
          {p.lines.map((i) => (
            <div class="oe-line" data-mo-row data-price={i.price} data-oe-line>
              <input type="hidden" name="keep_id" value={i.key} />
              <span class="oe-img">{i.image ? <img src={imageUrl(i.image)} alt="" width="48" height="48" loading="lazy" /> : <Icon name="package" size="sm" />}</span>
              <span class="oe-name"><b>{i.name}</b>{i.label ? <> ({i.label})</> : null}<small>প্রতিটা {taka(i.price)}</small></span>
              <label class="oe-qty"><span class="sr-only">পরিমাণ</span><input type="number" class="input" name="keep_qty" min={1} max={999} value={v.qty[i.key] ?? "1"} inputmode="numeric" /></label>
              <label class="oe-rm" title="এই পণ্যটা অর্ডার থেকে সরান"><input type="checkbox" name="remove" value={i.key} checked={v.remove.includes(i.key)} /><Icon name="x" size="sm" /><span class="oe-rm-a">সরান</span><span class="oe-rm-b">সরানো হবে · ফেরান</span></label>
            </div>
          ))}
        </div>
      ) : <p class="muted small">ক্রেতা যে পণ্য বেছেছিল সেটা আর চালু নেই — নিচ থেকে পণ্য বাছুন।</p>}

      <h3 class="mo-h oe-add-h"><Icon name="plus" size="sm" /> নতুন পণ্য যোগ করুন</h3>
      <div class="mo-items">
        {addRows.map((r, i) => (
          <div class="mo-row" data-mo-row data-extra={i > 0 && !r.item ? "1" : undefined}>
            <select name="item" class="input" aria-label={`নতুন পণ্য ${bn(i + 1)}`}>
              <option value="">— পণ্য বাছুন —</option>
              {p.options.map((x) => (
                <option value={x.value} data-price={x.price} selected={x.value === r.item} disabled={x.stock !== null && x.stock <= 0}>
                  {x.label} — {taka(x.price)}{x.stock !== null ? (x.stock <= 0 ? " (স্টক নেই)" : ` (স্টক ${bn(x.stock)})`) : ""}
                </option>
              ))}
            </select>
            <input type="number" class="input" name="qty" min={1} max={999} value={r.qty || "1"} aria-label="পরিমাণ" inputmode="numeric" />
          </div>
        ))}
        {e.items && <small class="error">{e.items}</small>}
        <button type="button" class="btn btn-outline btn-sm" data-mo-add hidden><Icon name="plus" size="sm" /> আরেকটা পণ্য</button>
      </div>

      <h3 class="mo-h"><Icon name="users" size="sm" /> ক্রেতা</h3>
      <div class="form-grid">
        <label class="field"><span>নাম</span><input name="name" value={v.name} required maxlength={100} />{e.name && <small class="error">{e.name}</small>}</label>
        <label class="field"><span>মোবাইল</span><input name="phone" value={v.phone} required maxlength={20} inputmode="tel" readonly={p.phoneLocked} />{e.phone && <small class="error">{e.phone}</small>}</label>
      </div>
      <label class="field"><span>ঠিকানা</span><textarea name="address" rows={2} required maxlength={300}>{v.address}</textarea>{e.address && <small class="error">{e.address}</small>}</label>
      {p.rates.one ? <span hidden><input type="radio" name="area" value={v.area === "inside" ? "inside" : "outside"} checked /></span> : (
      <div class="field"><span>ডেলিভারি এলাকা</span>
        <label class="inline-check"><input type="radio" name="area" value="inside" checked={v.area !== "outside"} /> {AREA_LABEL.inside} ({taka(p.rates.inside)})</label>
        <label class="inline-check"><input type="radio" name="area" value="outside" checked={v.area === "outside"} /> {AREA_LABEL.outside} ({taka(p.rates.outside)})</label>
      </div>
      )}
      <div class="form-grid">
        <label class="field"><span>ডেলিভারি চার্জ (৳)</span><input type="number" name="delivery" min={0} max={100000} value={v.delivery} inputmode="numeric" /><small class="muted">এলাকা বদলালে নিজে বদলায় — চাইলে হাতে লিখুন</small></label>
        <label class="field"><span>ছাড় (৳)</span><input type="number" name="discount" min={0} max={10000000} value={v.discount} inputmode="numeric" /></label>
      </div>
      <label class="field"><span>ক্রেতার নোট</span><input name="note" value={v.note} maxlength={300} /></label>

      <div class="mo-total oe-total" data-mo-total>
        <span>পণ্য <b data-mo-sub>৳০</b></span><span>ডেলিভারি <b data-mo-del>৳০</b></span><span>ছাড় <b data-mo-dis>৳০</b></span>
        <span class="mo-grand">{p.was != null ? "নতুন মোট" : "মোট"} <b data-mo-grand>৳০</b></span>
        {p.was != null && <small class="oe-was">আগে ছিল {taka(p.was)}</small>}
      </div>
    </>
  );
};

/** পুরো অর্ডার এডিট: পণ্য যোগ/বাদ/পরিমাণ, ক্রেতার তথ্য, ডেলিভারি, ছাড় — এক জায়গায় */
export const OrderEditPage = (p: {
  order: Order; items: (OrderItem & { image?: string | null })[]; options: ManualOption[]; values: OrderEditValues;
  rates: { inside: number; outside: number; freeMin: number; one?: boolean }; error?: string; errors?: Record<string, string>;
}) => {
  const o = p.order;
  return (
    <>
      <p><a href={`/admin/orders/${o.id}`}>← অর্ডার {o.order_no}</a></p>
      <div class="detail-head">
        <h1>অর্ডার এডিট — {o.order_no} <StatusBadge s={o.status} /></h1>
      </div>
      <form method="post" action={`/admin/orders/${o.id}/edit`} class="admin-form sa-card mo-form oe-form" data-manual-order data-edit="1"
        data-inside={p.rates.inside} data-outside={p.rates.outside} data-free={p.rates.freeMin}>
        {p.error && <div class="alert alert-error">{p.error}</div>}
        {o.stock_applied ? <p class="oe-info"><Icon name="info" size="sm" /> অর্ডারটা কনফার্ম করা — পণ্য বা পরিমাণ বদলালে স্টক নিজে থেকে মিলে যাবে (বাড়লে কমবে, সরালে ফেরত যাবে)।</p> : null}
        {o.purchase_sent_at ? <p class="oe-info"><Icon name="info" size="sm" /> Facebook-এ Purchase আগেই আগের টাকায় গেছে — সেটা আর বদলায় না।</p> : null}
        {o.pay_status === "verified" && (o.advance_amount ?? 0) > 0 ? <p class="oe-info"><Icon name="wallet" size="sm" /> অগ্রিম {taka(o.advance_amount!)} পাওয়া গেছে — মোট এর চেয়ে কম করা যাবে না।</p> : null}
        <OrderFormBody linesTitle="অর্ডারের পণ্য" was={o.total} options={p.options} values={p.values} rates={p.rates} errors={p.errors}
          lines={p.items.map((i) => ({ key: String(i.id), name: i.product_name, label: i.variant_label, price: i.price, image: i.image }))} />
        <div class="oe-actions">
          <button class="btn btn-primary"><Icon name="check" size="sm" /> সেভ করুন</button>
          <a href={`/admin/orders/${o.id}`} class="btn btn-outline">বাতিল</a>
        </div>
        <p class="muted small">সেভ করলে কী কী বদলেছে তা অর্ডারের "পরিবর্তনের ইতিহাস"-এ থাকবে। ইনভয়েস, স্টিকার আর কুরিয়ারের COD নতুন টাকায় যাবে।</p>
      </form>
    </>
  );
};

/** অসম্পূর্ণ অর্ডার থেকে অর্ডার বানানো — এডিট পাতার মতোই ফর্ম (ক্রেতার বাছা পণ্য আগে থেকে বসানো) */
export const IncompleteConvertPage = (p: {
  rowId: number; phone: string; lines: EditLineView[]; options: ManualOption[]; values: OrderEditValues;
  rates: { inside: number; outside: number; freeMin: number; one?: boolean }; blocked: boolean; blockReason?: string | null; confirm?: boolean; error?: string; errors?: Record<string, string>;
}) => (
  <>
    <p><a href="/admin/incomplete">← অসম্পূর্ণ অর্ডার</a></p>
    <div class="detail-head"><h1>অর্ডার বানান — {p.phone}</h1></div>
    <form method="post" action={`/admin/incomplete/${p.rowId}/convert`} class="admin-form sa-card mo-form oe-form" data-manual-order data-edit="1"
      data-inside={p.rates.inside} data-outside={p.rates.outside} data-free={p.rates.freeMin}>
      <p class="oe-info"><Icon name="info" size="sm" /> ক্রেতার সাথে কথা বলে পণ্য, পরিমাণ আর ঠিকানা ঠিক করে নিন। অর্ডারটা "নতুন" তালিকায় যাবে।</p>
      {p.blockReason && <div class="alert alert-warn">ক্রেতা নিজে অর্ডার জমা দিয়েছিল, কিন্তু অর্ডার সুরক্ষার নিয়মে আটকেছে — কারণ: <b>{GUARD_REASON_LABEL[p.blockReason as GuardReason] ?? p.blockReason}</b>। কথা বলে আসল ক্রেতা হলে এখান থেকে অর্ডার বানান।</div>}
      {p.blocked && <div class="alert alert-error">এই নম্বর আপনার ফেক অর্ডার ব্লক তালিকায় আছে — নিশ্চিত হয়ে তারপর বানান।</div>}
      {p.error && <div class="alert alert-error">{p.error}</div>}
      <OrderFormBody linesTitle="ক্রেতার বাছা পণ্য" options={p.options} values={p.values} rates={p.rates} errors={p.errors} lines={p.lines} phoneLocked />
      <label class="inline-check mo-confirm">
        <input type="checkbox" name="confirm" value="1" checked={!!p.confirm} />
        <span><b>এখনই কনফার্ম করুন</b> — ক্রেতার সাথে কথা বলে নিশ্চিত হলে। স্টক কমবে, Facebook-এ Purchase যাবে (Pixel চালু থাকলে)। না বাছলে অর্ডার "নতুন"-এ থাকবে।</span>
      </label>
      <div class="oe-actions">
        <button class="btn btn-primary"><Icon name="check" size="sm" /> অর্ডার বানান</button>
        <a href="/admin/incomplete" class="btn btn-outline">বাতিল</a>
      </div>
    </form>
  </>
);
