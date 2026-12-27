/**
 * পাইকারি (B2B) সাইটের পেজ: তালিকা, অর্ডার শিটসহ পণ্য, রেজিস্ট্রেশন/লগইন, দোকানের অ্যাকাউন্ট, কার্ট, চেকআউট, ধন্যবাদ।
 * চেহারা থিমের style.css-এ (class fx-…)। `buyer` না থাকলে কোথাও দাম লেখা যাবে না (data-attribute-এও নয়)।
 */
import { bn, dhakaTime, enNum, imageUrl, taka } from "../lib/format";
import { sanitizeHtml } from "../lib/sanitize";
import { AREA_LABEL, type Order, type OrderItem } from "../lib/orders";
import { deliveryCharge, type Settings } from "../lib/settings";
import { allFreeDelivery, parseOptions, type Category, type Product } from "../lib/products";
import { cartTotals, colorInfo, MAX_LINE_QTY, NO_RULE, SHOP_TYPES, unitPrice, type Buyer, type CartGroup, type Rule, type SheetBlock } from "../lib/wholesale";
import { soldOut } from "../lib/stock";
import { ASSET_VERSION } from "./layout";
import { waHref } from "./pro";
import { Art, artFor, Ui } from "./wholesale-icons";

export type FormProps = { values: Record<string, string>; errors: Record<string, string>; alert?: string; next?: string };
export type BuyerOrder = { id: number; order_no: string; status: string; outcome: string | null; total: number; created_at: string; pcs: number };
type Rules = Map<number, Rule> | undefined;

const Pic = ({ p, cat, size = 320, eager }: { p: Pick<Product, "image" | "name">; cat?: string; size?: number; eager?: boolean }) => p.image
  ? <img src={imageUrl(p.image)} alt={p.name} width={size} height={size} loading={eager ? undefined : "lazy"} />
  : <Art k={artFor(p.name, cat)} size={72} />;

/* ---------- পণ্যের কার্ড ---------- */
export const WholesaleCard = ({ p, rule = NO_RULE, buyer, cat }: { p: Product; rule?: Rule; buyer?: Buyer | null; cat?: string }) => {
  const low = rule.tiers.length ? Math.min(p.price, ...rule.tiers.map((t) => t.price)) : p.price;
  const color = colorInfo(p, rule);
  return (
    <a href={`/product/${p.slug}`} class="fx-card">
      <span class="fx-card-pic"><Pic p={p} cat={cat} />{soldOut(p) && <i class="fx-out">স্টক শেষ</i>}</span>
      <span class="fx-card-body">
        <b class="fx-card-name">{p.name}</b>
        <small class="fx-card-meta">{rule.moq > 1 ? `সর্বনিম্ন ${bn(rule.moq)} পিস` : "১ পিস থেকে"}{(p.variant_count ?? 0) > 1 ? ` · ${bn(p.variant_count!)} ${color ? "সাইজ" : "রকম"}` : ""}</small>
        {color && <small class="fx-card-meta">{color.random ? "র‍্যান্ডম রং" : `রং: ${color.short}`}</small>}
        {buyer
          ? <span class="fx-card-price"><b>{taka(low)}</b>{low < p.price && <> – {taka(p.price)}</>} <small>/পিস</small></span>
          : <span class="fx-card-lock"><Ui n="lock" size={15} /> দাম দেখতে লগইন</span>}
      </span>
    </a>
  );
};

export const ListView = (o: { title: string; products: Product[]; more: boolean; pageNo: number; base: string; cats: { id: number; name: string }[]; active?: number; subs?: Category[]; buyer?: Buyer | null; rules?: Rules; desc?: string }) => (
  <div class="fx-wrap fx-page">
    <h1>{o.title}</h1>
    <nav class="fx-chips" aria-label="ক্যাটাগরি">
      <a href="/search" class={o.active ? "" : "on"}>সব পণ্য</a>
      {o.cats.map((x) => <a href={`/c/${x.id}`} class={x.id === o.active ? "on" : ""}>{x.name}</a>)}
    </nav>
    {!!o.subs?.length && <nav class="fx-chips fx-chips-sub" aria-label="সাব-ক্যাটাগরি">{o.subs.map((x) => <a href={`/c/${x.id}`}>{x.name}</a>)}</nav>}
    {o.products.length
      ? <div class="fx-grid">{o.products.map((p) => <WholesaleCard p={p} rule={o.rules?.get(p.id)} buyer={o.buyer} cat={o.cats.find((x) => x.id === p.category_id)?.name} />)}</div>
      : <div class="fx-empty"><p>এখানে কোনো পণ্য পাওয়া যায়নি।</p><a href="/search" class="fx-btn">সব পণ্য দেখুন</a></div>}
    {(o.pageNo > 1 || o.more) && <div class="fx-pager">{o.pageNo > 1 && <a class="fx-btn fx-btn-line" href={`${o.base}page=${o.pageNo - 1}`}>আগের পাতা</a>}{o.more && <a class="fx-btn fx-btn-line" href={`${o.base}page=${o.pageNo + 1}`}>পরের পাতা</a>}</div>}
    {o.desc && <div class="fx-prose" dangerouslySetInnerHTML={{ __html: o.desc }} />}
  </div>
);

/* ---------- পণ্য + অর্ডার শিট ---------- */
const SWATCH: [RegExp, string][] = [
  [/কালো|black/i, "#1c1a1c"], [/সাদা|white/i, "#ffffff"], [/লাল|red/i, "#c81e34"], [/মেরুন|maroon/i, "#6d1427"], [/গোলাপি|pink/i, "#ee7fa6"], [/স্কিন|নুড|skin|nude/i, "#e3b797"], [/বেগুনি|purple/i, "#74479b"],
  [/আকাশি|sky/i, "#86c5ea"], [/নেভি|navy/i, "#1d2b56"], [/নীল|blue/i, "#2c5fc3"], [/সবুজ|green/i, "#2d8455"], [/হলুদ|yellow/i, "#f0c33c"], [/কমলা|orange/i, "#ec8232"], [/ছাই|ধূসর|gr[ae]y/i, "#8d8b90"], [/বাদামি|কফি|brown|coffee/i, "#74503a"], [/ঘিয়া|অফ|cream|beige/i, "#efe3cc"],
];
const swatch = (c: string) => SWATCH.find(([re]) => re.test(c))?.[1];

const PriceLadder = ({ p, rule }: { p: Product; rule: Rule }) => {
  const steps = [{ min: rule.moq, price: p.price }, ...rule.tiers.filter((t) => t.min > rule.moq)];
  // প্রথম ধাপগুলো সর্বনিম্নের নিচে থাকলে শুরুর দাম সেই ধাপেরটাই
  steps[0]!.price = rule.tiers.reduce((x, t) => (rule.moq >= t.min ? t.price : x), p.price);
  return (
    <ol class="fx-ladder" aria-label="পরিমাণ অনুযায়ী দাম">
      {steps.map((t, i) => (
        <li data-min={String(t.min)}>
          <span>{steps[i + 1] ? `${bn(t.min)}–${bn(steps[i + 1]!.min - 1)}` : `${bn(t.min)}+`} পিস</span>
          <b>{taka(t.price)}</b>
        </li>
      ))}
    </ol>
  );
};

export const ProductView = (o: { p: Product; images: string[]; blocks: SheetBlock[]; rule: Rule; buyer: Buyer | null; picks: Map<number, number>; category: { id: number; name: string } | null; error?: string; s: Settings }) => {
  const { p, rule, buyer, blocks } = o;
  const plain = blocks.every((b) => !b.cells.length);
  const out = soldOut(p);
  const here = `/product/${p.slug}`;
  const color = colorInfo(p, rule);
  // এক অপশনের পণ্যে সেই অপশনের নাম (সাইজ, শেড…)
  const opts = parseOptions(p.options_json);
  const unit = opts.length === 1 ? opts[0]!.name : "সাইজ";
  const cell = (id: number, label: string, unitDelta: number, off: boolean) => (
    <label class={`fx-cell${off ? " off" : ""}`}>
      <span>{label}</span>
      <input type="text" inputmode="numeric" autocomplete="off" name={`q_${id}`} maxlength={3} value={o.picks.get(id) ? String(o.picks.get(id)) : ""} placeholder="০" disabled={off} data-delta={String(unitDelta)} aria-label={`${label}, কত পিস`} />
      {off && <small>নেই</small>}
    </label>
  );
  return (
    <div class="fx-wrap fx-page fx-product">
      <nav class="fx-crumb" aria-label="পথ"><a href="/">হোম</a>{o.category && <> / <a href={`/c/${o.category.id}`}>{o.category.name}</a></>}</nav>
      <div class="fx-product-in">
        <div class="fx-photos">
          <div class="fx-photo-main"><Pic p={{ image: o.images[0] ?? null, name: p.name }} cat={o.category?.name} size={640} eager /></div>
          {color?.random && o.images.length > 0 && <p class="fx-photo-note">ছবির রং নমুনা। মাল র‍্যান্ডম রঙে যাবে।</p>}
          {o.images.length > 1 && <div class="fx-photo-more">{o.images.slice(1).map((k) => <a href={imageUrl(k)} target="_blank" rel="noopener"><img src={imageUrl(k)} alt="" width="160" height="160" loading="lazy" /></a>)}</div>}
        </div>
        <div class="fx-buy">
          <h1>{p.name}</h1>
          {p.short_desc && <p class="fx-lead">{p.short_desc}</p>}
          <p class="fx-moq">সর্বনিম্ন অর্ডার <b>{bn(rule.moq)} পিস</b>{blocks.length > 1 || (blocks[0]?.cells.length ?? 0) > 1 ? (color || blocks[0]?.color == null ? `, সব ${unit} মিলিয়ে` : ", সাইজ আর রং মিলিয়ে") : ""}</p>
          {color && (
            <div class="fx-color">
              <b>{color.random ? "রং র‍্যান্ডম" : "রং"}</b>
              {color.names.length > 0 && <span class="fx-color-names">{color.names.map((n) => <em>{swatch(n) && <i style={`background:${swatch(n)}`}></i>}{n}</em>)}</span>}
              {color.random && <p>{color.names.length ? "এই রংগুলো থেকে মিলিয়ে দেওয়া হবে।" : "যে রং স্টকে থাকবে, মিলিয়ে দেওয়া হবে।"} নির্দিষ্ট রং বেছে নেওয়া যাবে না।</p>}
            </div>
          )}
          {buyer ? <PriceLadder p={p} rule={rule} /> : (
            <div class="fx-gate">
              <Ui n="lock" size={24} />
              <div><b>পাইকারি দাম শুধু দোকানদারদের জন্য</b><p>দোকানের নাম আর মোবাইল নম্বর দিয়ে রেজিস্ট্রেশন করলেই দাম দেখতে পাবেন।</p></div>
              <a class="fx-btn" href={`/register?next=${encodeURIComponent(here)}`}>দোকান রেজিস্টার করুন</a>
              <a class="fx-link" href={`/login?next=${encodeURIComponent(here)}`}>আগেই করা আছে? লগইন করুন</a>
            </div>
          )}
          {o.error && <p class="fx-alert" role="alert">{o.error}</p>}
          {out ? <p class="fx-alert">এই পণ্য এখন স্টকে নেই।</p> : buyer ? (
            <form method="post" action="/sheet" class="fx-sheet" data-sheet data-base={String(p.price)} data-moq={String(rule.moq)} data-tiers={JSON.stringify(rule.tiers)}>
              <input type="hidden" name="product_id" value={String(p.id)} />
              <h2>{plain ? "কয় পিস লাগবে?" : `কোন ${unit} কয় পিস?`}</h2>
              {plain ? <div class="fx-cells">{cell(0, "মোট পিস", 0, false)}</div> : blocks.map((b) => (
                <fieldset class="fx-block" data-block>
                  <legend>{b.color ? <>{swatch(b.color) && <i style={`background:${swatch(b.color)}`}></i>}{b.color}</> : unit}</legend>
                  <span class="fx-fill" data-fill hidden>সব ঘরে {[3, 6, 12].map((n) => <button type="button" data-n={String(n)}>{bn(n)}</button>)}<button type="button" data-n="0">মুছুন</button></span>
                  <div class="fx-cells">{b.cells.map(({ variant: v, size }) => cell(v.id, size, unitPrice(p, v, [], 0) - p.price, !v.active))}</div>
                </fieldset>
              ))}
              <div class="fx-sum">
                <p data-hint aria-live="polite">ঘরে পিস লিখুন, মোট দাম নিচে দেখাবে।</p>
                <div class="fx-sum-row"><span><b data-qty>{bn(0)}</b> পিস</span><span class="fx-sum-unit" data-unit></span><strong data-total>{taka(0)}</strong></div>
                <button class="fx-btn fx-btn-block">{o.picks.size && !o.error ? "কার্ট আপডেট করুন" : "কার্টে রাখুন"}</button>
              </div>
            </form>
          ) : !plain && (
            <div class="fx-avail">
              <h2>যা পাওয়া যায়</h2>
              {blocks.map((b) => <p>{b.color && <b>{swatch(b.color) && <i style={`background:${swatch(b.color)}`}></i>}{b.color}</b>}<span>{b.cells.filter((x) => x.variant.active).map((x) => <em>{x.size}</em>)}</span></p>)}
            </div>
          )}
        </div>
      </div>
      {p.details_html && <div class="fx-prose" dangerouslySetInnerHTML={{ __html: sanitizeHtml(p.details_html) }} />}
      {buyer && <script src={`/custom-themes/femitex/sheet.js?v=${ASSET_VERSION}`} defer></script>}
    </div>
  );
};

/* ---------- ফর্ম ---------- */
const Field = (o: { name: string; label: string; f: FormProps; type?: string; hint?: string; auto?: string; mode?: "tel"; max?: number }) => (
  <label class="fx-field">
    <span>{o.label}</span>
    <input type={o.type ?? "text"} name={o.name} value={o.type === "password" ? undefined : o.f.values[o.name] ?? ""} required autocomplete={o.auto} inputmode={o.mode} maxlength={o.max ?? 100} aria-invalid={o.f.errors[o.name] ? "true" : undefined} />
    {o.f.errors[o.name] ? <small class="fx-err">{o.f.errors[o.name]}</small> : o.hint && <small>{o.hint}</small>}
  </label>
);
const AreaField = ({ f, label, charge }: { f: FormProps; label: string; charge?: { inside: number; outside: number } }) => (
  <fieldset class="fx-field fx-radio">
    <legend>{label}</legend>
    {(["inside", "outside"] as const).map((k) => <label><input type="radio" name="area" value={k} checked={f.values.area === k} required /> <span>{AREA_LABEL[k]}{charge && <small>ডেলিভারি {taka(charge[k])}</small>}</span></label>)}
    {f.errors.area && <small class="fx-err">{f.errors.area}</small>}
  </fieldset>
);

export const RegisterView = (f: FormProps) => (
  <div class="fx-wrap fx-page fx-narrow">
    <h1>দোকান রেজিস্ট্রেশন</h1>
    <p class="fx-lead">রেজিস্ট্রেশন করলেই পাইকারি দাম দেখতে পাবেন আর অর্ডার দিতে পারবেন।</p>
    {f.alert && <p class="fx-alert" role="alert">{f.alert}</p>}
    <form method="post" action="/register" class="fx-form">
      <input type="hidden" name="next" value={f.next || "/"} />
      <Field name="shop_name" label="দোকানের নাম" f={f} auto="organization" />
      <Field name="owner_name" label="আপনার নাম" f={f} auto="name" />
      <Field name="phone" label="মোবাইল নম্বর" f={f} type="tel" mode="tel" auto="tel" max={20} hint="এই নম্বর দিয়েই পরে লগইন করবেন" />
      <Field name="password" label="পাসওয়ার্ড" f={f} type="password" auto="new-password" hint="অন্তত ৬ অক্ষর" />
      <label class="fx-field"><span>দোকানের ধরন</span>
        <select name="shop_type" required><option value="">বাছাই করুন</option>{SHOP_TYPES.map((t) => <option value={t} selected={f.values.shop_type === t}>{t}</option>)}</select>
        {f.errors.shop_type && <small class="fx-err">{f.errors.shop_type}</small>}
      </label>
      <Field name="district" label="জেলা" f={f} max={40} />
      <Field name="address" label="দোকানের ঠিকানা" f={f} auto="street-address" max={300} hint="মার্কেট বা বাজারের নাম, রাস্তা, থানা" />
      <AreaField f={f} label="দোকান কোথায়?" />
      <button class="fx-btn fx-btn-block">রেজিস্ট্রেশন করুন</button>
    </form>
    <p class="fx-alt">আগেই রেজিস্টার করা আছে? <a href={`/login?next=${encodeURIComponent(f.next || "/")}`}>লগইন করুন</a></p>
  </div>
);

export const LoginView = (f: FormProps & { s: Settings }) => (
  <div class="fx-wrap fx-page fx-narrow">
    <h1>দোকানদার লগইন</h1>
    {f.alert && <p class="fx-alert" role="alert">{f.alert}</p>}
    <form method="post" action="/login" class="fx-form">
      <input type="hidden" name="next" value={f.next || "/"} />
      <Field name="phone" label="মোবাইল নম্বর" f={f} type="tel" mode="tel" auto="tel" max={20} />
      <Field name="password" label="পাসওয়ার্ড" f={f} type="password" auto="current-password" />
      <button class="fx-btn fx-btn-block">লগইন করুন</button>
    </form>
    <p class="fx-alt">নতুন দোকান? <a href={`/register?next=${encodeURIComponent(f.next || "/")}`}>রেজিস্ট্রেশন করুন</a></p>
    {f.s.contact_phone && <p class="fx-alt">পাসওয়ার্ড ভুলে গেলে কল করুন: <a href={`tel:${enNum(f.s.contact_phone)}`}>{enNum(f.s.contact_phone)}</a></p>}
  </div>
);

/* ---------- দোকানের অ্যাকাউন্ট ---------- */
const STATUS: Record<string, string> = { new: "কনফার্মের অপেক্ষায়", confirmed: "কনফার্ম হয়েছে", shipped: "পাঠানো হয়েছে", cancelled: "বাতিল", fake: "বাতিল" };
const statusText = (o: { status: string; outcome?: string | null }) => (o.outcome === "delivered" ? "পৌঁছে গেছে" : o.outcome === "returned" ? "ফেরত এসেছে" : STATUS[o.status] ?? o.status);

export const AccountView = ({ buyer: b, orders, notice }: { buyer: Buyer; orders: BuyerOrder[]; notice?: string }) => (
  <div class="fx-wrap fx-page">
    <div class="fx-acc-head">
      <div><h1>{b.shop_name}</h1><p class="fx-lead">{b.owner_name} · {b.phone}<br />{[b.address, b.district].filter(Boolean).join(", ")}</p></div>
      <form method="post" action="/logout"><button class="fx-btn fx-btn-line">লগআউট</button></form>
    </div>
    {notice && <p class="fx-alert">{notice}</p>}
    <h2>আগের অর্ডার</h2>
    {orders.length === 0 ? <div class="fx-empty"><p>এখনো কোনো অর্ডার দেননি।</p><a href="/search" class="fx-btn">পণ্য দেখুন</a></div> : (
      <ul class="fx-orders">{orders.map((o) => (
        <li>
          <div><a href={`/thanks?o=${encodeURIComponent(o.order_no)}`}><b>{o.order_no}</b></a><small>{dhakaTime(o.created_at)}</small></div>
          <div><b>{taka(o.total)}</b><small>{bn(o.pcs)} পিস · {statusText(o)}</small></div>
          <form method="post" action="/account/reorder"><input type="hidden" name="order_id" value={String(o.id)} /><button class="fx-btn fx-btn-line">আবার অর্ডার</button></form>
        </li>
      ))}</ul>
    )}
  </div>
);

/* ---------- কার্ট, চেকআউট, ধন্যবাদ ---------- */
const ColorLine = ({ g }: { g: CartGroup }) => {
  const c = colorInfo(g.p, g.rule);
  return c && <small>{c.random ? `র‍্যান্ডম রং${c.names.length ? ` (${c.names.join(", ")})` : ""}` : `রং: ${c.short}`}</small>;
};
const Lines = ({ g }: { g: CartGroup }) => (
  <ul class="fx-lines">{g.lines.map((l) => <li><span>{l.label ?? "পরিমাণ"}</span><span>{bn(l.qty)} × {taka(l.unit)}</span><b>{taka(l.qty * l.unit)}</b></li>)}</ul>
);

export const CartView = ({ groups, minOrder }: { groups: CartGroup[]; minOrder: number }) => {
  const t = cartTotals(groups);
  const lowTotal = t.subtotal < minOrder;
  const blocked = lowTotal || groups.some((g) => g.problem);
  return (
    <div class="fx-wrap fx-page">
      <h1>কার্ট</h1>
      {!groups.length ? <div class="fx-empty"><p>কার্ট খালি। পণ্যের পেজে সাইজ ধরে পিস লিখে যোগ করুন।</p><a href="/search" class="fx-btn">পণ্য দেখুন</a></div> : (
        <div class="fx-cart">
          <div>{groups.map((g) => (
            <section class={`fx-item${g.problem ? " bad" : ""}`}>
              <div class="fx-item-head">
                <span class="fx-item-pic"><Pic p={g.p} size={72} /></span>
                <div><a href={`/product/${g.p.slug}`}><b>{g.p.name}</b></a><small>{bn(g.qty)} পিস</small><ColorLine g={g} /></div>
                <strong>{taka(g.total)}</strong>
              </div>
              {g.problem && <p class="fx-alert">{g.problem}</p>}
              <Lines g={g} />
              <div class="fx-item-act"><a class="fx-btn fx-btn-line" href={`/product/${g.p.slug}`}>পিস বদলান</a><form method="post" action="/cart/remove"><input type="hidden" name="product_id" value={String(g.p.id)} /><button class="fx-link">বাদ দিন</button></form></div>
            </section>
          ))}</div>
          <aside class="fx-total">
            <div><span>মোট পিস</span><b>{bn(t.qty)}</b></div>
            <div class="big"><span>পণ্যের দাম</span><b>{taka(t.subtotal)}</b></div>
            {lowTotal && <p class="fx-alert">সর্বনিম্ন {taka(minOrder)} টাকার অর্ডার করতে হবে। আর {taka(minOrder - t.subtotal)} বাকি।</p>}
            {blocked ? <button class="fx-btn fx-btn-block" disabled>উপরের সমস্যা ঠিক করুন</button> : <a class="fx-btn fx-btn-block" href="/checkout">অর্ডার নিশ্চিত করুন</a>}
            <a class="fx-link" href="/search">আরও পণ্য যোগ করুন</a>
          </aside>
        </div>
      )}
    </div>
  );
};

export const CheckoutView = (o: FormProps & { buyer: Buyer; groups: CartGroup[]; s: Settings; closed?: string }) => {
  const t = cartTotals(o.groups);
  const fd = allFreeDelivery(o.groups.map((g) => g.p));
  const charge = { inside: deliveryCharge(o.s, "inside", t.subtotal, fd), outside: deliveryCharge(o.s, "outside", t.subtotal, fd) };
  return (
    <div class="fx-wrap fx-page">
      <h1>অর্ডার নিশ্চিত করুন</h1>
      {(o.closed || o.alert) && <p class="fx-alert" role="alert">{o.alert || o.closed}</p>}
      <form method="post" action="/order" class="fx-cart">
        <div class="fx-form">
          <p class="fx-shop"><Ui n="store" /> <b>{o.buyer.shop_name}</b></p>
          <Field name="name" label="যিনি মাল বুঝে নেবেন" f={o} auto="name" />
          <Field name="phone" label="মোবাইল নম্বর" f={o} type="tel" mode="tel" auto="tel" max={20} />
          <Field name="address" label="কোথায় পাঠাব" f={o} auto="street-address" max={500} />
          <AreaField f={o} label="এলাকা" charge={charge} />
          <label class="fx-field"><span>নোট (না দিলেও চলে)</span><textarea placeholder="বিশেষ কোনো রং চাইলে লিখুন, স্টকে থাকলে চেষ্টা করা হবে" name="note" rows={2} maxlength={300}>{o.values.note ?? ""}</textarea></label>
        </div>
        <aside class="fx-total">
          {o.groups.map((g) => <details><summary><span>{g.p.name}<small>{bn(g.qty)} পিস</small></span><b>{taka(g.total)}</b></summary><ColorLine g={g} /><Lines g={g} /></details>)}
          <div><span>মোট পিস</span><b>{bn(t.qty)}</b></div>
          <div><span>পণ্যের দাম</span><b>{taka(t.subtotal)}</b></div>
          <div class="fx-by-area" data-area="inside"><span>ডেলিভারিসহ মোট, ঢাকার ভিতরে</span><b>{taka(t.subtotal + charge.inside)}</b></div>
          <div class="fx-by-area" data-area="outside"><span>ডেলিভারিসহ মোট, ঢাকার বাইরে</span><b>{taka(t.subtotal + charge.outside)}</b></div>
          <p class="fx-cod"><Ui n="check" /> ক্যাশ অন ডেলিভারি। মাল হাতে পেয়ে টাকা দেবেন।</p>
          <button class="fx-btn fx-btn-block" disabled={!!o.closed}>অর্ডার দিন</button>
        </aside>
      </form>
    </div>
  );
};

export const ThanksView = ({ order: o, items, s, fresh }: { order: Order; items: OrderItem[]; s: Settings; fresh: boolean }) => {
  const byProduct = new Map<string, OrderItem[]>();
  for (const i of items) byProduct.set(i.product_name, [...(byProduct.get(i.product_name) ?? []), i]);
  const wa = waHref(s);
  return (
    <div class="fx-wrap fx-page fx-narrow">
      {fresh && o.status === "new"
        ? <div class="fx-done"><Ui n="check" size={30} /><h1>অর্ডার পেয়েছি</h1><p>আমরা <b>{enNum(o.phone)}</b> নম্বরে কল করে অর্ডারটা মিলিয়ে নেব, তারপর মাল পাঠাব।</p></div>
        : <h1>অর্ডারের বিবরণ</h1>}
      <div class="fx-total">
        <div><span>অর্ডার নম্বর</span><b>{o.order_no}</b></div>
        <div><span>অবস্থা</span><b>{statusText(o)}</b></div>
        {[...byProduct].map(([name, list]) => (
          <section><h2>{name}</h2><ul class="fx-lines">{list.map((i) => <li><span>{i.variant_label ?? "পরিমাণ"}</span><span>{bn(i.qty)} × {taka(i.price)}</span><b>{taka(i.qty * i.price)}</b></li>)}</ul></section>
        ))}
        <div><span>মোট পিস</span><b>{bn(items.reduce((n, i) => n + i.qty, 0))}</b></div>
        <div><span>পণ্যের দাম</span><b>{taka(o.subtotal)}</b></div>
        <div><span>ডেলিভারি, {AREA_LABEL[o.area]}</span><b>{taka(o.delivery_charge)}</b></div>
        {o.discount > 0 && <div><span>ছাড়</span><b>-{taka(o.discount)}</b></div>}
        <div class="big"><span>মাল পেয়ে দেবেন</span><b>{taka(o.total)}</b></div>
        <p class="fx-lead">{o.name}, {o.address}</p>
      </div>
      <div class="fx-row"><a class="fx-btn" href="/search">আরও পণ্য দেখুন</a><a class="fx-btn fx-btn-line" href="/account">সব অর্ডার</a>{wa && <a class="fx-btn fx-btn-line" href={wa} target="_blank" rel="noopener">WhatsApp</a>}</div>
    </div>
  );
};
