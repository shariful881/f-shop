/**
 * সুপার অ্যাডমিন → কাস্টম ডিজাইন: ক্লায়েন্টের জন্য বানানো আলাদা ডিজাইনের প্রজেক্ট।
 * প্রতিটা প্রজেক্টের key = কোডের ফোল্ডার src/shop/custom-themes/<key>/ ।
 * অবস্থা: বানানো চলছে → ক্লায়েন্ট দেখছে (প্রিভিউ লিংক) → লাইভ (দোকানে চালু) / বন্ধ (মূল থিমে ফেরত)।
 * দোকানের অ্যাডমিন প্যানেল সবার মতোই — শুধু দোকানের চেহারা আলাদা।
 */
import type { Hono } from "hono";
import { bn, taka } from "../shop/lib/format";
import { str, toInt } from "../shop/lib/http";
import { CUSTOM_KEY_RE, CUSTOM_META } from "../shop/custom-themes/meta";
import { clearShopCache } from "./resolve";
import { managedUntil } from "./billing";
import { shopUrl, slugTaken, validateSlug, type PCtx, type PEnv } from "./lib";
import { hashPassword } from "../shop/lib/auth";
import { normalizePhone } from "../shop/lib/phone";
import { Card } from "./super-views";

type Helpers = {
  page: (c: PCtx, title: string, active: string, body: unknown, status?: 200 | 404 | 422, actions?: unknown) => Promise<Response>;
  allowed: (c: PCtx, perm: string) => boolean;
  forbidden: (c: PCtx) => Response;
  flash: (c: PCtx, type: "ok" | "error", text: string) => void;
  audit: (c: PCtx, action: string, targetType: string | null, targetId: string | null, detail?: string) => Promise<void>;
  readablePassword: () => string;
};

export type CustomProject = {
  id: number; key: string; client_name: string; client_phone: string; shop_id: string | null;
  package: string; price: number; paid: number; status: "design" | "review" | "live" | "paused";
  due_date: string | null; notes: string; preview_token: string; created_at: string; updated_at: string;
  shop_slug?: string | null; shop_name?: string | null;
  shop_status?: string | null; shop_plan?: string | null; shop_trial_ends?: string | null; shop_trial_left?: number | null; shop_managed?: number | null; shop_managed_until?: string | null;
};

export const CT_STATUS: Record<CustomProject["status"], string> = { design: "বানানো চলছে", review: "ক্লায়েন্ট দেখছে", live: "লাইভ", paused: "বন্ধ" };
const STATUS_CLS: Record<CustomProject["status"], string> = { design: "", review: "sa-badge-warn", live: "sa-badge-ok", paused: "" };
const PACKAGES = ["বেসিক", "স্ট্যান্ডার্ড", "প্রিমিয়াম"];

/** ক্লায়েন্টকে দেখানোর সময় টেস্ট অর্ডার দেওয়া যায় — ছোট ট্রায়াল (সাধারণ ট্রায়ালের নিয়মেই শেষ হয়, তারপর প্যাকেজ রিচার্জ লাগে) */
export const TEST_TRIAL_DAYS = 7;
export const TEST_TRIAL_ORDERS = 20;

const newToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
const hasCode = (key: string) => Object.prototype.hasOwnProperty.call(CUSTOM_META, key);

const Steps = () => (
  <ol class="sa-muted" style="margin:0;padding-left:20px;line-height:1.8">
    <li>এখানে নতুন প্রজেক্ট খুলুন — <b>key</b> হবে কোডের ফোল্ডারের নাম (যেমন <code>rojoni</code> → <code>custom-themes/rojoni/</code>)। সাথে প্রজেক্টের নিজের দোকান (সাবডোমেইন, যেমন <code>rojoni.sellxbd.com</code>) অ্যাডমিন প্যানেলসহ তৈরি হয় — ডোমেইন কেনার আগেই ক্লায়েন্টকে পুরো সাইট আর প্যানেল দেখানো যায়।</li>
    <li>Claude-কে বলুন: <i>"custom-themes/rojoni প্রজেক্টের ডিজাইন বানাও — …"</i> (নিশ, পছন্দের সাইট, রং)। পরে বদল লাগলেও একইভাবে প্রজেক্টের নাম দিয়ে বলুন।</li>
    <li>কোড লাইভ হলে "কোড" ঘরে ✓ দেখাবে। প্রজেক্টের নিজের দোকানে ডিজাইন নিজে থেকেই চালু হয় — সাবডোমেইনের লিংক আর প্যানেলের লগইন ক্লায়েন্টকে দিন। ক্লায়েন্টের আগে থেকে চালু দোকান হলে <b>প্রিভিউ লিংক</b> পাঠান — ক্রেতারা তখনো আগের ডিজাইন দেখে।</li>
    <li>ক্লায়েন্ট রাজি হলে ডোমেইন কিনে/যোগ করে দোকানে লাগান। সমস্যা হলে <b>বন্ধ</b> করলেই আগের থিমে ফেরত।</li>
  </ol>
);

/** প্রজেক্টের জন্য নতুন দোকান (সাবডোমেইন + অ্যাডমিন প্যানেল) */
const NewShopFields = ({ keyHint, open }: { keyHint?: string; open: boolean }) => (
  <fieldset class="ct-newshop" style="border:1px dashed #cbd5e1;border-radius:12px;padding:12px;margin:6px 0">
    <legend style="padding:0 6px;font-weight:600">প্রজেক্টের দোকান (সাবডোমেইন)</legend>
    <label style="display:flex;gap:8px;align-items:center;font-weight:500"><input type="checkbox" name="new_shop" value="1" checked={open} /> নতুন দোকান বানান — অ্যাডমিন প্যানেলসহ পুরো সিস্টেম</label>
    <label>দোকানের ঠিকানা (সাবডোমেইন)</label>
    <input type="text" name="new_slug" maxlength={30} pattern="[a-z0-9][a-z0-9-]{1,28}[a-z0-9]" placeholder={keyHint || "joysemiz"} />
    <small class="sa-muted">খালি রাখলে key-টাই ঠিকানা হবে → <code>{keyHint || "key"}.sellxbd.com</code></small>
    <label>দোকানের নাম</label><input type="text" name="new_name" maxlength={60} placeholder="খালি রাখলে ক্লায়েন্টের নাম" />
    <label>প্যানেলে লগইনের ইমেইল (ঐচ্ছিক — খালি রাখলে একটা ঠিকানা বানানো হবে, পরে বদলানো যায়)</label>
    <input type="email" name="new_email" maxlength={120} placeholder="client@gmail.com" />
    <small class="sa-muted">পাসওয়ার্ড নিজে তৈরি হয়ে একবার দেখাবে। দোকান কাস্টম সার্ভিসে চালু হয় — ট্রায়াল, প্যাকেজ বা বিল নেই, মেয়াদ আনলিমিটেড (পরে প্রজেক্টের পাতায় মেয়াদের তারিখ দেওয়া যায়)।</small>
  </fieldset>
);

const ProjectForm = ({ p, action }: { p?: CustomProject; action: string }) => (
  <form method="post" action={action} class="sa-form">
    {!p && <><label>key (কোডের ফোল্ডার — ইংরেজি ছোট হাতের অক্ষর, সংখ্যা, -)</label><input type="text" name="key" required pattern="[a-z][a-z0-9-]{1,29}" maxlength={30} placeholder="rojoni" /></>}
    <label>ক্লায়েন্টের নাম</label><input type="text" name="client_name" value={p?.client_name ?? ""} maxlength={80} required />
    <label>ক্লায়েন্টের মোবাইল</label><input type="tel" name="client_phone" value={p?.client_phone ?? ""} maxlength={20} />
    {!p && <NewShopFields open />}
    <label>{p ? "দোকানের slug" : "অথবা ক্লায়েন্টের চালু দোকানের slug (যেমন rojonifashion — দিলে নতুন দোকান হবে না)"}</label><input type="text" name="shop_slug" value={p?.shop_slug ?? ""} maxlength={40} />
    <label>প্যাকেজ</label>
    <input type="text" name="package" value={p?.package ?? ""} maxlength={40} list="ct-packages" />
    <datalist id="ct-packages">{PACKAGES.map((x) => <option value={x} />)}</datalist>
    <label>মোট দাম (৳)</label><input type="number" min="0" max="10000000" name="price" value={String(p?.price ?? 0)} />
    <label>পাওয়া গেছে (৳)</label><input type="number" min="0" max="10000000" name="paid" value={String(p?.paid ?? 0)} />
    <label>ডেলিভারির তারিখ</label><input type="date" name="due_date" value={p?.due_date ?? ""} />
    {p && (
      <>
        <label>অবস্থা</label>
        <select name="status">{(Object.keys(CT_STATUS) as CustomProject["status"][]).map((k) => <option value={k} selected={p.status === k}>{CT_STATUS[k]}</option>)}</select>
      </>
    )}
    <label>নোট (ক্লায়েন্ট কী চেয়েছে, পছন্দের সাইট, রং…)</label><textarea name="notes" rows={4} maxlength={3000}>{p?.notes ?? ""}</textarea>
    <button class="sa-btn sa-btn-primary">{p ? "সেভ করুন" : "প্রজেক্ট খুলুন"}</button>
  </form>
);

const ListPage = ({ rows }: { rows: CustomProject[] }) => {
  const due = rows.reduce((n, r) => n + Math.max(0, r.price - r.paid), 0);
  return (
    <div class="sa-grid-2">
      <Card title={`প্রজেক্ট (${bn(rows.length)})`} class="sa-span-2">
        <p class="sa-muted">লাইভ {bn(rows.filter((r) => r.status === "live").length)}টা · চলছে {bn(rows.filter((r) => r.status === "design" || r.status === "review").length)}টা · বাকি টাকা {taka(due)}</p>
        {rows.length === 0 ? <p class="sa-muted">এখনো কোনো কাস্টম ডিজাইনের প্রজেক্ট নেই।</p> : (
          <div class="sa-table-wrap">
            <table class="sa-table">
              <thead><tr><th>প্রজেক্ট</th><th>ক্লায়েন্ট</th><th>দোকান</th><th>অবস্থা</th><th>কোড</th><th class="num">দাম</th><th class="num">বাকি</th><th>ডেলিভারি</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr>
                    <td><a href={`/super/custom-designs/${r.id}`}><b>{r.key}</b></a>{r.package && <small class="sa-muted" style="display:block">{r.package}</small>}</td>
                    <td>{r.client_name}{r.client_phone && <small class="sa-muted" style="display:block">{r.client_phone}</small>}</td>
                    <td>{r.shop_slug ? <a href={`/super/shops/${r.shop_id}`}>{r.shop_name || r.shop_slug}</a> : <span class="sa-muted">—</span>}</td>
                    <td><span class={`sa-badge ${STATUS_CLS[r.status]}`}>{CT_STATUS[r.status]}</span></td>
                    <td>{hasCode(r.key) ? "✓" : <span class="sa-muted">বাকি</span>}</td>
                    <td class="num">{taka(r.price)}</td>
                    <td class="num">{r.price > r.paid ? taka(r.price - r.paid) : "—"}</td>
                    <td>{r.due_date ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="নতুন প্রজেক্ট"><ProjectForm action="/super/custom-designs" /></Card>
      <Card title="কাজের ধারা"><Steps /></Card>
    </div>
  );
};

const DetailPage = ({ p, preview, siteUrl, canEnter }: { p: CustomProject; preview: string | null; siteUrl: string | null; canEnter: boolean }) => (
  <div class="sa-grid-2">
    <Card title={`${p.key} — ${p.client_name}`}>
      <ProjectForm p={p} action={`/super/custom-designs/${p.id}`} />
    </Card>
    {p.shop_slug ? (
      <Card title="প্রজেক্টের দোকান">
        <div class="sa-form">
          <p><b>{p.shop_name || p.shop_slug}</b> — <code>{siteUrl?.replace(/^https?:\/\//, "")}</code></p>
          {siteUrl && <a class="sa-btn" href={siteUrl} target="_blank" rel="noopener">সাইট দেখুন ↗</a>}
          {siteUrl && <a class="sa-btn" href={`${siteUrl.replace(/\/$/, "")}/admin/login`} target="_blank" rel="noopener">প্যানেলের লগইন পেজ ↗</a>}
          {canEnter && <form method="post" action={`/super/shops/${p.shop_id}/impersonate`} target="_blank"><button class="sa-btn sa-btn-accent">পাসওয়ার্ড ছাড়া প্যানেলে ঢুকুন ↗</button></form>}
          {p.shop_managed ? (
            <form method="post" action={`/super/custom-designs/${p.id}/managed`} class="sa-form" style="border-top:1px solid #e5e7eb;padding-top:10px">
              <p style="margin:0"><b>কাস্টম সার্ভিস চালু</b> — ট্রায়াল, প্যাকেজ বা বিল নেই, "বাড়ন্ত" প্ল্যানের সব সুবিধা। এখন: {p.shop_managed_until ? `${p.shop_managed_until} পর্যন্ত` : "আনলিমিটেড"}{p.shop_status === "suspended" ? " (দোকান স্থগিত)" : ""}</p>
              <label>মেয়াদ শেষের তারিখ <small class="sa-muted">(খালি রাখলে আনলিমিটেড; এই দিন শেষে নতুন অর্ডার বন্ধ হয়)</small></label>
              <input type="date" name="managed_until" value={p.shop_managed_until ?? ""} />
              <input type="hidden" name="managed" value="1" />
              <button class="sa-btn sa-btn-primary">মেয়াদ সেভ করুন</button>
            </form>
          ) : (
            <>
              <p class="sa-muted" style="margin:4px 0 0">অর্ডার: {p.shop_status === "trial"
                ? <>টেস্ট ট্রায়াল চলছে — {p.shop_trial_ends ? `${p.shop_trial_ends.slice(0, 10)} পর্যন্ত` : ""}, আর {bn(p.shop_trial_left ?? 0)}টা কনফার্ম অর্ডার</>
                : p.shop_plan === "free" ? "বন্ধ — প্যাকেজ রিচার্জ হয়নি" : "চালু (প্যাকেজ আছে)"}</p>
              <form method="post" action={`/super/custom-designs/${p.id}/managed`} class="sa-form" onsubmit="return confirm('এই দোকান কাস্টম সার্ভিসে যাবে: ট্রায়াল/প্যাকেজের বিল বন্ধ, সব সুবিধা চালু। চালাবেন?')">
                <input type="hidden" name="managed" value="1" />
                <label>মেয়াদ শেষের তারিখ <small class="sa-muted">(খালি = আনলিমিটেড)</small></label>
                <input type="date" name="managed_until" />
                <button class="sa-btn sa-btn-accent">কাস্টম সার্ভিস চালু করুন (বিল ছাড়া)</button>
              </form>
            </>
          )}
          <a class="sa-btn sa-btn-ghost" href={`/super/shops/${p.shop_id}`}>দোকানের বিস্তারিত (ডোমেইন, পাসওয়ার্ড রিসেট)</a>
          <small class="sa-muted">ডোমেইন কেনার আগে এই সাবডোমেইনেই ক্লায়েন্টকে সাইট আর প্যানেল দেখান। পরে দোকানের প্যানেল → ডোমেইন থেকে ডোমেইন লাগালে সব লিংক সেখানে চলে যায়।</small>
        </div>
      </Card>
    ) : (
      <Card title="প্রজেক্টের দোকান বানান">
        <form method="post" action={`/super/custom-designs/${p.id}/shop`} class="sa-form">
          <NewShopFields keyHint={p.key} open />
          <button class="sa-btn sa-btn-primary">দোকান বানান</button>
        </form>
      </Card>
    )}
    <Card title="প্রিভিউ আর লাইভ">
      <div class="sa-form">
        <p>কোড: {hasCode(p.key)
          ? <>✓ আছে — <code>src/shop/custom-themes/{p.key}/</code> ({CUSTOM_META[p.key]!.name}, মূল থিম {CUSTOM_META[p.key]!.base})</>
          : <>বানানো বাকি — Claude-কে বলুন: <i>"custom-themes/{p.key} প্রজেক্টের ডিজাইন বানাও"</i></>}</p>
        <p>অবস্থা: <span class={`sa-badge ${STATUS_CLS[p.status]}`}>{CT_STATUS[p.status]}</span></p>
        {preview ? (
          <>
            <label>প্রিভিউ লিংক (ক্লায়েন্টকে পাঠান — শুধু যে খুলবে সে নতুন ডিজাইন দেখবে, ১ দিন মনে থাকে)</label>
            <input type="text" readonly value={preview} onclick="this.select()" />
            <a class="sa-btn" href={preview} target="_blank" rel="noopener">প্রিভিউ খুলুন ↗</a>
          </>
        ) : <p class="sa-muted">প্রিভিউর জন্য আগে দোকানের slug দিন{!hasCode(p.key) && " আর কোড বানান"}।</p>}
        {siteUrl && p.status === "live" && <a class="sa-btn" href={siteUrl} target="_blank" rel="noopener">লাইভ দোকান ↗</a>}
        <form method="post" action={`/super/custom-designs/${p.id}/token`} onsubmit="return confirm('পুরনো প্রিভিউ লিংক আর কাজ করবে না। নতুন বানাবেন?')">
          <button class="sa-btn">নতুন প্রিভিউ লিংক</button>
        </form>
        <small class="sa-muted">একটা দোকানে একবারে একটাই লাইভ ডিজাইন — নতুনটা লাইভ করলে আগেরটা নিজে "বন্ধ" হয়। দোকানদার নিজের প্যানেলে "আপনার জন্য বানানো ডিজাইন" দেখে; রং, লোগো, ব্যানার থিম এডিটরে বদলাতে পারে।</small>
      </div>
    </Card>
  </div>
);

async function readBody(c: PCtx) {
  const b = await c.req.parseBody();
  const due = str(b.due_date, 10);
  return {
    key: str(b.key, 30).toLowerCase(),
    client_name: str(b.client_name, 80),
    client_phone: str(b.client_phone, 20),
    shop_slug: str(b.shop_slug, 40).toLowerCase(),
    package: str(b.package, 40),
    price: Math.min(10_000_000, Math.max(0, toInt(b.price, 0))),
    paid: Math.min(10_000_000, Math.max(0, toInt(b.paid, 0))),
    due_date: /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
    notes: str(b.notes, 3000),
    status: (str(b.status, 10) in CT_STATUS ? str(b.status, 10) : "design") as CustomProject["status"],
    new_shop: b.new_shop === "1",
    new_slug: str(b.new_slug, 30).toLowerCase(),
    new_name: str(b.new_name, 60),
    new_email: str(b.new_email, 120).toLowerCase(),
  };
}

type NewShop = { slug: string; name: string; email: string; phone: string };

/** নতুন দোকান বানানো (সাইনআপের মতো, কিন্তু সুপার অ্যাডমিন থেকে — যাচাই করা ধরা হয়, নমুনা পণ্য ছাড়া) */
async function createProjectShop(c: PCtx, h: Helpers, f: NewShop): Promise<{ id: string; slug: string; email: string; password: string } | { error: string }> {
  const db = c.env.PLATFORM_DB;
  const slugErr = validateSlug(f.slug);
  if (slugErr) return { error: `দোকানের ঠিকানা: ${slugErr}` };
  if (await slugTaken(c.env, f.slug)) return { error: `"${f.slug}.${c.env.PLATFORM_DOMAIN}" ঠিকানা আগেই নেওয়া — অন্যটা দিন, অথবা চালু দোকান হলে নিচে slug দিন।` };
  const email = f.email || `${f.slug}@client.${c.env.PLATFORM_DOMAIN}`;
  if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return { error: "ইমেইল ঠিক নেই।" };
  const phone = normalizePhone(f.phone) || "";
  const dup = await db.prepare("SELECT slug FROM shops WHERE deleted_at IS NULL AND demo_niche IS NULL AND (lower(owner_email) = ? OR (? != '' AND owner_phone = ?)) LIMIT 1")
    .bind(email, phone, phone).first<{ slug: string }>();
  if (dup) return { error: `এই ক্লায়েন্টের ইমেইল/মোবাইলে আগেই দোকান আছে: ${dup.slug} — নতুন না বানিয়ে সেই slug দিন।` };
  const id = crypto.randomUUID();
  await db.prepare(
    `INSERT INTO shops (id, slug, name, owner_name, owner_phone, owner_email, status, trial_ends_at, trial_orders_left, plan, email_verified, phone_verified)
     VALUES (?, ?, ?, ?, ?, ?, 'active', NULL, 0, 'grow', 1, 1)`,
  ).bind(id, f.slug, f.name, f.name, phone || null, email).run();
  // কাস্টম ডেভেলপমেন্ট: ট্রায়াল/বিল নেই, মেয়াদ না দেওয়া পর্যন্ত আনলিমিটেড
  await db.prepare("UPDATE shops SET managed = 1, managed_until = NULL WHERE id = ?").bind(id).run();
  const password = h.readablePassword();
  await c.env.SHOP.getByName(id).setupShop({
    shopId: id, shopName: f.name, ownerName: f.name, ownerEmail: email, ownerPhone: phone, passwordHash: await hashPassword(password), seedDemo: false,
  });
  clearShopCache();
  return { id, slug: f.slug, email, password };
}

const LIST_SQL = "SELECT p.*, s.slug AS shop_slug, s.name AS shop_name, s.status AS shop_status, s.plan AS shop_plan, s.trial_ends_at AS shop_trial_ends, s.trial_orders_left AS shop_trial_left, s.managed AS shop_managed, s.managed_until AS shop_managed_until FROM custom_projects p LEFT JOIN shops s ON s.id = p.shop_id";

/** দোকান তৈরির পর একবারই — সাইট, প্যানেলের লগইন, পাসওয়ার্ড আর ক্লায়েন্টকে পাঠানোর মেসেজ */
const ShopReady = ({ projectId, keyName, client, phone, site, login, email, password, live }: {
  projectId: number; keyName: string; client: string; phone: string; site: string; login: string; email: string; password: string; live: boolean;
}) => {
  const msg = `আসসালামু আলাইকুম ${client}, আপনার ওয়েবসাইট তৈরি হয়েছে।\n\nসাইট: ${site}\nঅ্যাডমিন প্যানেল: ${login}\nইমেইল: ${email}\nপাসওয়ার্ড: ${password}\n\nলগইন করে সেটিংস থেকে নিজের পাসওয়ার্ড দিয়ে দিন। ডোমেইন কেনার পর এই সাইটেই লাগানো হবে। — SellxBD`;
  const p = normalizePhone(phone);
  const wa = p ? `https://wa.me/${p.replace(/^0/, "880")}?text=${encodeURIComponent(msg)}` : null;
  const row = (label: string, v: string, big = false) => (
    <div class="pw-row"><span>{label}</span><code class={big ? "pw-big" : undefined}>{v}</code><button type="button" class="sa-btn sa-btn-sm sa-btn-ghost" data-copy-text={v}><span>কপি</span></button></div>
  );
  return (
    <div class="sa-card pw-card">
      <h2>✅ প্রজেক্টের দোকান তৈরি হয়েছে</h2>
      <p class="sa-muted">{keyName} — {client}। {live ? "কাস্টম ডিজাইন এই দোকানে চালু।" : `ডিজাইন বানানো হলে চালু হবে — Claude-কে বলুন: custom-themes/${keyName} প্রজেক্টের ডিজাইন বানাও।`} পুরো অ্যাডমিন প্যানেল আর সিস্টেম সবার মতোই।</p>
      <div class="pw-rows">{row("সাইট", site)}{row("প্যানেলের লগইন", login)}{row("ইমেইল", email)}{row("পাসওয়ার্ড", password, true)}</div>
      <p class="pw-warn">⚠️ পাসওয়ার্ড শুধু এখনই দেখা যাচ্ছে — পেজ ছাড়লে আর দেখা যাবে না। দরকার হলে দোকানের পাতা থেকে নতুন পাসওয়ার্ড বানানো যায়।</p>
      <h3>ক্লায়েন্টকে পাঠানোর মেসেজ</h3>
      <textarea class="pw-msg" readonly rows={9}>{msg}</textarea>
      <div class="pw-actions">
        <button type="button" class="sa-btn" data-copy-text={msg}><span>কপি</span></button>
        {wa && <a class="sa-btn sa-btn-ghost" href={wa} target="_blank" rel="noopener">WhatsApp-এ পাঠান</a>}
        <a class="sa-btn sa-btn-ghost" href={site} target="_blank" rel="noopener">সাইট দেখুন ↗</a>
        <a class="sa-btn sa-btn-ghost" href={`/super/custom-designs/${projectId}`}>← প্রজেক্টে ফিরুন</a>
      </div>
    </div>
  );
};

function shopReady(c: PCtx, h: Helpers, projectId: number, key: string, client: string, phone: string, r: { slug: string; email: string; password: string }, live: boolean) {
  c.header("cache-control", "no-store");
  const site = shopUrl(c.env, r.slug).replace(/\/+$/, "");
  return h.page(c, `কাস্টম ডিজাইন — ${key}`, "custom-designs",
    <ShopReady projectId={projectId} keyName={key} client={client} phone={phone} site={site} login={`${site}/admin/login`} email={r.email} password={r.password} live={live} />);
}

export function registerSuperCustomDesigns(app: Hono<PEnv>, h: Helpers) {
  app.get("/custom-designs", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const rows = (await c.env.PLATFORM_DB.prepare(`${LIST_SQL} ORDER BY CASE p.status WHEN 'review' THEN 0 WHEN 'design' THEN 1 WHEN 'live' THEN 2 ELSE 3 END, p.id DESC`).all<CustomProject>()).results;
    return h.page(c, "কাস্টম ডিজাইন", "custom-designs", <ListPage rows={rows} />);
  });

  app.post("/custom-designs", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const db = c.env.PLATFORM_DB;
    const f = await readBody(c);
    if (!CUSTOM_KEY_RE.test(f.key)) { h.flash(c, "error", "key ভুল — ইংরেজি ছোট হাতের অক্ষর দিয়ে শুরু, শুধু a-z, 0-9, -, ২–৩০ অক্ষর।"); return c.redirect("/super/custom-designs", 303); }
    if (!f.client_name) { h.flash(c, "error", "ক্লায়েন্টের নাম দিন।"); return c.redirect("/super/custom-designs", 303); }
    if (await db.prepare("SELECT 1 FROM custom_projects WHERE key = ?").bind(f.key).first()) { h.flash(c, "error", `"${f.key}" নামে প্রজেক্ট আগেই আছে।`); return c.redirect("/super/custom-designs", 303); }
    let shopId: string | null = null;
    let made: { slug: string; email: string; password: string } | null = null;
    if (f.shop_slug) {
      shopId = (await db.prepare("SELECT id FROM shops WHERE slug = ?").bind(f.shop_slug).first<{ id: string }>())?.id ?? null;
      if (!shopId) { h.flash(c, "error", `"${f.shop_slug}" নামে কোনো দোকান নেই।`); return c.redirect("/super/custom-designs", 303); }
    } else if (f.new_shop) {
      const r = await createProjectShop(c, h, { slug: f.new_slug || f.key, name: f.new_name || f.client_name, email: f.new_email, phone: f.client_phone });
      if ("error" in r) { h.flash(c, "error", r.error); return c.redirect("/super/custom-designs", 303); }
      shopId = r.id; made = r;
      await h.audit(c, "custom_design.shop", "shop", r.id, `${f.key}: ${r.slug}`);
    }
    // প্রজেক্টের নিজের দোকানে কোড থাকলে ডিজাইন সাথে সাথে চালু (দোকানটা শুধু এই ক্লায়েন্টের)
    const status = made && hasCode(f.key) ? "live" : "design";
    const r = await db.prepare(`INSERT INTO custom_projects (key, client_name, client_phone, shop_id, package, price, paid, due_date, notes, status, preview_token) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`)
      .bind(f.key, f.client_name, f.client_phone, shopId, f.package, f.price, f.paid, f.due_date, f.notes, status, newToken()).first<{ id: number }>();
    if (made) clearShopCache();
    await h.audit(c, "custom_design.create", "custom_project", String(r!.id), `${f.key} — ${f.client_name}`);
    if (made) return shopReady(c, h, r!.id, f.key, f.client_name, f.client_phone, made, status === "live");
    h.flash(c, "ok", `প্রজেক্ট "${f.key}" খোলা হয়েছে। এবার Claude-কে বলুন: custom-themes/${f.key} প্রজেক্টের ডিজাইন বানাও।`);
    return c.redirect(`/super/custom-designs/${r!.id}`, 303);
  });

  app.get("/custom-designs/:id{[0-9]+}", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const p = await c.env.PLATFORM_DB.prepare(`${LIST_SQL} WHERE p.id = ?`).bind(toInt(c.req.param("id"))).first<CustomProject>();
    if (!p) return h.page(c, "পাওয়া যায়নি", "custom-designs", <p>এই প্রজেক্ট নেই।</p>, 404);
    const preview = p.shop_slug && hasCode(p.key) ? shopUrl(c.env, p.shop_slug, `/?__ct=${p.preview_token}`) : null;
    const siteUrl = p.shop_slug ? shopUrl(c.env, p.shop_slug) : null;
    return h.page(c, `কাস্টম ডিজাইন — ${p.key}`, "custom-designs", <DetailPage p={p} preview={preview} siteUrl={siteUrl} canEnter={h.allowed(c, "shop.impersonate")} />);
  });

  app.post("/custom-designs/:id{[0-9]+}", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const db = c.env.PLATFORM_DB;
    const id = toInt(c.req.param("id"));
    const old = await db.prepare("SELECT * FROM custom_projects WHERE id = ?").bind(id).first<CustomProject>();
    if (!old) return c.redirect("/super/custom-designs", 303);
    const f = await readBody(c);
    const back = `/super/custom-designs/${id}`;
    let shopId: string | null = null;
    if (f.shop_slug) {
      shopId = (await db.prepare("SELECT id FROM shops WHERE slug = ?").bind(f.shop_slug).first<{ id: string }>())?.id ?? null;
      if (!shopId) { h.flash(c, "error", `"${f.shop_slug}" নামে কোনো দোকান নেই।`); return c.redirect(back, 303); }
    }
    if (f.status === "live" && !shopId) { h.flash(c, "error", "লাইভ করতে আগে দোকানের slug দিন।"); return c.redirect(back, 303); }
    if (f.status === "live" && !hasCode(old.key)) { h.flash(c, "error", `কোড এখনো লাইভ হয়নি (src/shop/custom-themes/${old.key}/) — আগে ডিজাইন বানিয়ে লাইভ করুন।`); return c.redirect(back, 303); }
    const stmts = [
      db.prepare(`UPDATE custom_projects SET client_name = ?, client_phone = ?, shop_id = ?, package = ?, price = ?, paid = ?, due_date = ?, notes = ?, status = ?, updated_at = datetime('now') WHERE id = ?`)
        .bind(f.client_name || old.client_name, f.client_phone, shopId, f.package, f.price, f.paid, f.due_date, f.notes, f.status, id),
    ];
    // এক দোকানে একটাই লাইভ ডিজাইন
    if (f.status === "live") stmts.unshift(db.prepare("UPDATE custom_projects SET status = 'paused', updated_at = datetime('now') WHERE shop_id = ? AND status = 'live' AND id != ?").bind(shopId, id));
    await db.batch(stmts);
    clearShopCache();
    await h.audit(c, "custom_design.update", "custom_project", String(id), `${old.key}: ${CT_STATUS[old.status]} → ${CT_STATUS[f.status]}${shopId ? ` · shop ${f.shop_slug}` : ""}`);
    h.flash(c, "ok", f.status !== old.status && f.status === "live" ? `"${old.key}" এখন দোকানে লাইভ (১ মিনিটের মধ্যে সবাই দেখবে)।` : "সেভ হয়েছে।");
    return c.redirect(back, 303);
  });

  app.post("/custom-designs/:id{[0-9]+}/shop", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const db = c.env.PLATFORM_DB;
    const id = toInt(c.req.param("id"));
    const p = await db.prepare("SELECT * FROM custom_projects WHERE id = ?").bind(id).first<CustomProject>();
    if (!p) return c.redirect("/super/custom-designs", 303);
    const back = `/super/custom-designs/${id}`;
    if (p.shop_id) { h.flash(c, "error", "এই প্রজেক্টে আগেই দোকান আছে।"); return c.redirect(back, 303); }
    const f = await readBody(c);
    const r = await createProjectShop(c, h, { slug: f.new_slug || p.key, name: f.new_name || p.client_name, email: f.new_email, phone: p.client_phone });
    if ("error" in r) { h.flash(c, "error", r.error); return c.redirect(back, 303); }
    const live = hasCode(p.key);
    await db.prepare(`UPDATE custom_projects SET shop_id = ?, status = CASE WHEN ? THEN 'live' ELSE status END, updated_at = datetime('now') WHERE id = ?`).bind(r.id, live ? 1 : 0, id).run();
    clearShopCache();
    await h.audit(c, "custom_design.shop", "shop", r.id, `${p.key}: ${r.slug}`);
    return shopReady(c, h, id, p.key, p.client_name, p.client_phone, r, live);
  });

  app.post("/custom-designs/:id{[0-9]+}/test-trial", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const id = toInt(c.req.param("id"));
    const back = `/super/custom-designs/${id}`;
    const p = await c.env.PLATFORM_DB.prepare("SELECT shop_id FROM custom_projects WHERE id = ?").bind(id).first<{ shop_id: string | null }>();
    if (!p?.shop_id) { h.flash(c, "error", "আগে প্রজেক্টের দোকান বানান।"); return c.redirect(back, 303); }
    // শুধু প্যাকেজ ছাড়া চালু দোকানে — টাকা দেওয়া প্যাকেজ বা স্থগিত দোকানে হাত দেয় না
    const r = await c.env.PLATFORM_DB.prepare(
      `UPDATE shops SET status = 'trial', trial_ends_at = datetime('now', '+' || ? || ' days'), trial_orders_left = ?, status_changed_at = datetime('now')
       WHERE id = ? AND status = 'active' AND plan = 'free'`,
    ).bind(TEST_TRIAL_DAYS, TEST_TRIAL_ORDERS, p.shop_id).run();
    if (!r.meta.changes) { h.flash(c, "error", "এই দোকানে টেস্ট ট্রায়াল দেওয়া যায় না (প্যাকেজ আছে বা দোকান স্থগিত)।"); return c.redirect(back, 303); }
    clearShopCache();
    await h.audit(c, "custom_design.test_trial", "shop", p.shop_id, `${TEST_TRIAL_DAYS} দিন / ${TEST_TRIAL_ORDERS} অর্ডার`);
    h.flash(c, "ok", `টেস্ট অর্ডার চালু — ${TEST_TRIAL_DAYS} দিন বা ${TEST_TRIAL_ORDERS}টা কনফার্ম অর্ডার পর্যন্ত। তারপর প্যাকেজ রিচার্জ হলে অর্ডার চলবে।`);
    return c.redirect(back, 303);
  });

  // কাস্টম সার্ভিস: চালু করা আর মেয়াদের তারিখ (খালি = আনলিমিটেড)
  app.post("/custom-designs/:id{[0-9]+}/managed", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const id = toInt(c.req.param("id"));
    const back = `/super/custom-designs/${id}`;
    const p = await c.env.PLATFORM_DB.prepare("SELECT shop_id FROM custom_projects WHERE id = ?").bind(id).first<{ shop_id: string | null }>();
    if (!p?.shop_id) { h.flash(c, "error", "আগে প্রজেক্টের দোকান বানান।"); return c.redirect(back, 303); }
    const raw = str((await c.req.parseBody()).managed_until, 10).trim();
    const until = managedUntil(raw);
    if (raw && !until) { h.flash(c, "error", "তারিখ ঠিক নেই।"); return c.redirect(back, 303); }
    await c.env.PLATFORM_DB.prepare(
      `UPDATE shops SET managed = 1, managed_until = ?, plan = 'grow', trial_ends_at = NULL, trial_orders_left = 0,
         next_bill_at = NULL, usage_reset_at = NULL, unpaid_until = NULL, low_balance_since = NULL, plan_next = NULL, cycle_next = NULL,
         status = CASE WHEN status = 'trial' THEN 'active' ELSE status END
       WHERE id = ? AND deleted_at IS NULL`,
    ).bind(until, p.shop_id).run();
    clearShopCache();
    await h.audit(c, "custom_design.managed", "shop", p.shop_id, until ? `মেয়াদ ${until}` : "আনলিমিটেড");
    h.flash(c, "ok", until ? `কাস্টম সার্ভিস চালু — ${until} পর্যন্ত।` : "কাস্টম সার্ভিস চালু — আনলিমিটেড।");
    return c.redirect(back, 303);
  });

  app.post("/custom-designs/:id{[0-9]+}/token", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const id = toInt(c.req.param("id"));
    await c.env.PLATFORM_DB.prepare("UPDATE custom_projects SET preview_token = ?, updated_at = datetime('now') WHERE id = ?").bind(newToken(), id).run();
    await h.audit(c, "custom_design.token", "custom_project", String(id));
    h.flash(c, "ok", "নতুন প্রিভিউ লিংক তৈরি — পুরনোটা আর কাজ করবে না।");
    return c.redirect(`/super/custom-designs/${id}`, 303);
  });
}
