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
import { shopUrl, type PCtx, type PEnv } from "./lib";
import { Card } from "./super-views";

type Helpers = {
  page: (c: PCtx, title: string, active: string, body: unknown, status?: 200 | 404 | 422, actions?: unknown) => Promise<Response>;
  allowed: (c: PCtx, perm: string) => boolean;
  forbidden: (c: PCtx) => Response;
  flash: (c: PCtx, type: "ok" | "error", text: string) => void;
  audit: (c: PCtx, action: string, targetType: string | null, targetId: string | null, detail?: string) => Promise<void>;
};

export type CustomProject = {
  id: number; key: string; client_name: string; client_phone: string; shop_id: string | null;
  package: string; price: number; paid: number; status: "design" | "review" | "live" | "paused";
  due_date: string | null; notes: string; preview_token: string; created_at: string; updated_at: string;
  shop_slug?: string | null; shop_name?: string | null;
};

export const CT_STATUS: Record<CustomProject["status"], string> = { design: "বানানো চলছে", review: "ক্লায়েন্ট দেখছে", live: "লাইভ", paused: "বন্ধ" };
const STATUS_CLS: Record<CustomProject["status"], string> = { design: "", review: "sa-badge-warn", live: "sa-badge-ok", paused: "" };
const PACKAGES = ["বেসিক", "স্ট্যান্ডার্ড", "প্রিমিয়াম"];

const newToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
const hasCode = (key: string) => Object.prototype.hasOwnProperty.call(CUSTOM_META, key);

const Steps = () => (
  <ol class="sa-muted" style="margin:0;padding-left:20px;line-height:1.8">
    <li>এখানে নতুন প্রজেক্ট খুলুন — <b>key</b> হবে কোডের ফোল্ডারের নাম (যেমন <code>rojoni</code> → <code>custom-themes/rojoni/</code>)।</li>
    <li>Claude-কে বলুন: <i>"custom-themes/rojoni প্রজেক্টের ডিজাইন বানাও — …"</i> (নিশ, পছন্দের সাইট, রং)। পরে বদল লাগলেও একইভাবে প্রজেক্টের নাম দিয়ে বলুন।</li>
    <li>কোড লাইভ হলে "কোড" ঘরে ✓ দেখাবে। দোকান বসিয়ে <b>প্রিভিউ লিংক</b> ক্লায়েন্টকে পাঠান — ক্রেতারা তখনো আগের ডিজাইন দেখে।</li>
    <li>ক্লায়েন্ট রাজি হলে অবস্থা <b>লাইভ</b> করুন। সমস্যা হলে <b>বন্ধ</b> করলেই আগের থিমে ফেরত।</li>
  </ol>
);

const ProjectForm = ({ p, action }: { p?: CustomProject; action: string }) => (
  <form method="post" action={action} class="sa-form">
    {!p && <><label>key (কোডের ফোল্ডার — ইংরেজি ছোট হাতের অক্ষর, সংখ্যা, -)</label><input type="text" name="key" required pattern="[a-z][a-z0-9-]{1,29}" maxlength={30} placeholder="rojoni" /></>}
    <label>ক্লায়েন্টের নাম</label><input type="text" name="client_name" value={p?.client_name ?? ""} maxlength={80} required />
    <label>ক্লায়েন্টের মোবাইল</label><input type="tel" name="client_phone" value={p?.client_phone ?? ""} maxlength={20} />
    <label>দোকানের slug (যেমন rojonifashion — না খোলা থাকলে পরে দিন)</label><input type="text" name="shop_slug" value={p?.shop_slug ?? ""} maxlength={40} />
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

const DetailPage = ({ p, preview, siteUrl }: { p: CustomProject; preview: string | null; siteUrl: string | null }) => (
  <div class="sa-grid-2">
    <Card title={`${p.key} — ${p.client_name}`}>
      <ProjectForm p={p} action={`/super/custom-designs/${p.id}`} />
    </Card>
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
  };
}

const LIST_SQL = "SELECT p.*, s.slug AS shop_slug, s.name AS shop_name FROM custom_projects p LEFT JOIN shops s ON s.id = p.shop_id";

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
    if (f.shop_slug) {
      shopId = (await db.prepare("SELECT id FROM shops WHERE slug = ?").bind(f.shop_slug).first<{ id: string }>())?.id ?? null;
      if (!shopId) { h.flash(c, "error", `"${f.shop_slug}" নামে কোনো দোকান নেই।`); return c.redirect("/super/custom-designs", 303); }
    }
    const r = await db.prepare(`INSERT INTO custom_projects (key, client_name, client_phone, shop_id, package, price, paid, due_date, notes, preview_token) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`)
      .bind(f.key, f.client_name, f.client_phone, shopId, f.package, f.price, f.paid, f.due_date, f.notes, newToken()).first<{ id: number }>();
    await h.audit(c, "custom_design.create", "custom_project", String(r!.id), `${f.key} — ${f.client_name}`);
    h.flash(c, "ok", `প্রজেক্ট "${f.key}" খোলা হয়েছে। এবার Claude-কে বলুন: custom-themes/${f.key} প্রজেক্টের ডিজাইন বানাও।`);
    return c.redirect(`/super/custom-designs/${r!.id}`, 303);
  });

  app.get("/custom-designs/:id{[0-9]+}", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const p = await c.env.PLATFORM_DB.prepare(`${LIST_SQL} WHERE p.id = ?`).bind(toInt(c.req.param("id"))).first<CustomProject>();
    if (!p) return h.page(c, "পাওয়া যায়নি", "custom-designs", <p>এই প্রজেক্ট নেই।</p>, 404);
    const preview = p.shop_slug && hasCode(p.key) ? shopUrl(c.env, p.shop_slug, `/?__ct=${p.preview_token}`) : null;
    const siteUrl = p.shop_slug ? shopUrl(c.env, p.shop_slug) : null;
    return h.page(c, `কাস্টম ডিজাইন — ${p.key}`, "custom-designs", <DetailPage p={p} preview={preview} siteUrl={siteUrl} />);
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

  app.post("/custom-designs/:id{[0-9]+}/token", async (c) => {
    if (!h.allowed(c, "settings")) return h.forbidden(c);
    const id = toInt(c.req.param("id"));
    await c.env.PLATFORM_DB.prepare("UPDATE custom_projects SET preview_token = ?, updated_at = datetime('now') WHERE id = ?").bind(newToken(), id).run();
    await h.audit(c, "custom_design.token", "custom_project", String(id));
    h.flash(c, "ok", "নতুন প্রিভিউ লিংক তৈরি — পুরনোটা আর কাজ করবে না।");
    return c.redirect(`/super/custom-designs/${id}`, 303);
  });
}
