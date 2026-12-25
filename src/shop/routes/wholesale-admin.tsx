/**
 * পাইকারি দোকানের অ্যাডমিন (শুধু meta.wholesale চালু থাকলে):
 * /admin/buyers — দোকানদারের তালিকা, বন্ধ/চালু, নতুন পাসওয়ার্ড; /admin/wholesale — সর্বনিম্ন পিস আর দামের ধাপ, শুরুর নমুনা পণ্য।
 */
import type { Hono } from "hono";
import type { AppEnv, Ctx } from "../env";
import { bn, dhakaTime, taka } from "../lib/format";
import { str, toInt } from "../lib/http";
import { hashPassword } from "../lib/auth";
import { parseOptions, syncVariants } from "../lib/products";
import { allRules, COLOR_MODES, colorOption, dropColorOption, isWholesale, parseColors, MAX_TIERS, NO_RULE, type Buyer, type ColorMode, type Tier } from "../lib/wholesale";
import { Icon } from "../views/icons";
import { Badge, EmptyState, PageHead } from "../views/ui";

type Render = (c: Ctx, title: string, active: string, body: unknown, status?: 200 | 404 | 422) => Promise<Response>;
type Flash = (c: Ctx, type: "ok" | "error", text: string) => void;
type BuyerRow = Buyer & { orders: number; spent: number; last_order: string | null };
type RuleRow = { id: number; name: string; price: number; is_active: number; options_json: string | null };
const MODE_LABEL: Record<ColorMode, string> = { random: "র‍্যান্ডম রং", single: "এক রং", pick: "দোকানদার রং বেছে নেবে", none: "রং লেখা লাগবে না" };
const PER = 50;
const digits = (v: unknown) => toInt(String(v ?? "").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/[,\s]/g, ""));

/** শুরুর ক্যাটাগরি আর নমুনা পণ্য (ক্লায়েন্টকে দেখানোর জন্য) — নাম আর দাম পরে বদলাতে হবে */
const SAMPLES: { cat: string; name: string; slug: string; price: number; moq: number; tiers: Tier[]; colors?: string; options: { name: string; values: string[] }[] }[] = [
  { cat: "ব্রা", name: "কটন ব্রা (নমুনা)", slug: "sample-cotton-bra", price: 120, moq: 12, tiers: [{ min: 60, price: 110 }, { min: 120, price: 100 }], colors: "কালো, স্কিন, মেরুন", options: [{ name: "সাইজ", values: ["30", "32", "34", "36", "38", "40"] }] },
  { cat: "পেন্টি", name: "কটন পেন্টি (নমুনা)", slug: "sample-cotton-panty", price: 60, moq: 24, tiers: [{ min: 72, price: 55 }, { min: 144, price: 50 }], colors: "কালো, গোলাপি, সাদা", options: [{ name: "সাইজ", values: ["M", "L", "XL", "XXL"] }] },
  { cat: "নিকাব", name: "নিকাব (নমুনা)", slug: "sample-niqab", price: 90, moq: 12, tiers: [{ min: 48, price: 80 }], colors: "কালো, নেভি, কফি", options: [] },
  { cat: "মাস্ক", name: "কাপড়ের মাস্ক (নমুনা)", slug: "sample-cloth-mask", price: 25, moq: 50, tiers: [{ min: 200, price: 22 }, { min: 500, price: 20 }], colors: "কালো, সাদা, নেভি", options: [] },
  { cat: "হাত মোজা", name: "হাত মোজা (নমুনা)", slug: "sample-hand-socks", price: 45, moq: 24, tiers: [{ min: 120, price: 40 }], colors: "কালো, স্কিন", options: [{ name: "সাইজ", values: ["ছোট", "মাঝারি", "বড়"] }] },
  { cat: "পা মোজা", name: "পা মোজা (নমুনা)", slug: "sample-foot-socks", price: 35, moq: 24, tiers: [{ min: 120, price: 30 }], colors: "কালো, স্কিন, সাদা", options: [] },
];

export function registerWholesaleAdmin(admin: Hono<AppEnv>, render: Render, flash: Flash) {
  const gone = (c: Ctx) => render(c, "পাওয়া যায়নি", "", <p class="empty">এই পেজ শুধু পাইকারি দোকানের জন্য।</p>, 404);
  const guard = (h: (c: Ctx) => Response | Promise<Response>) => (c: Ctx) => (isWholesale(c.var.settings) ? h(c) : gone(c));

  admin.get("/buyers", guard(async (c) => {
    const q = str(c.req.query("q"), 60);
    const pageNo = Math.max(1, toInt(c.req.query("page"), 1));
    const like = `%${q.replace(/[%_]/g, "")}%`;
    const { results } = await c.env.DB.prepare(
      `SELECT b.id, b.shop_name, b.owner_name, b.phone, b.shop_type, b.district, b.address, b.area, b.status, b.created_at, b.last_login_at,
              COUNT(o.id) orders, COALESCE(SUM(CASE WHEN o.status IN ('confirmed', 'shipped') THEN o.total END), 0) spent, MAX(o.created_at) last_order
       FROM buyers b LEFT JOIN orders o ON o.buyer_id = b.id
       WHERE b.shop_name LIKE ?1 OR b.owner_name LIKE ?1 OR b.phone LIKE ?1 OR b.district LIKE ?1
       GROUP BY b.id ORDER BY b.id DESC LIMIT ?2 OFFSET ?3`,
    ).bind(like, PER + 1, (pageNo - 1) * PER).all<BuyerRow>();
    const total = (await c.env.DB.prepare("SELECT COUNT(*) n FROM buyers").first<{ n: number }>())?.n ?? 0;
    const canEdit = c.var.admin?.role !== "orders";
    const link = (n: number) => `/admin/buyers?page=${n}&q=${encodeURIComponent(q)}`;
    return render(c, "দোকানদার", "buyers", <>
      <PageHead title="দোকানদার" desc={`মোট ${bn(total)}টা দোকান রেজিস্টার করেছে। কেউ পাসওয়ার্ড ভুলে গেলে এখান থেকে নতুনটা দিন।`} />
      <form method="get" action="/admin/buyers" class="search"><input type="search" name="q" value={q} placeholder="দোকান, নাম, নম্বর বা জেলা" /><button class="btn"><Icon name="search" size="sm" /> খুঁজুন</button></form>
      {!results.length ? <div class="sa-card"><EmptyState icon="store" title={q ? "এমন কোনো দোকান নেই" : "এখনো কেউ রেজিস্টার করেনি"} text="দোকানদার সাইটে রেজিস্ট্রেশন করলে এখানে আসবে।" /></div> : (
        <div class="table-wrap"><table class="table">
          <thead><tr><th>দোকান</th><th>ঠিকানা</th><th>অর্ডার</th><th>মোট কেনা</th><th>যোগ দিয়েছে</th><th></th></tr></thead>
          <tbody>{results.slice(0, PER).map((b) => (
            <tr>
              <td><strong>{b.shop_name}</strong> {b.status === "blocked" && <Badge tone="bad">বন্ধ</Badge>}<br /><span class="small">{b.owner_name} · <a href={`tel:${b.phone}`}>{b.phone}</a></span><br /><span class="muted small">{b.shop_type}</span></td>
              <td class="small">{b.address}<br />{b.district}</td>
              <td>{b.orders ? <a href={`/admin/orders?q=${encodeURIComponent(b.phone)}`}>{bn(b.orders)}</a> : bn(0)}{b.last_order && <><br /><span class="muted small">শেষ {dhakaTime(b.last_order)}</span></>}</td>
              <td>{taka(b.spent)}</td>
              <td class="muted small">{dhakaTime(b.created_at)}</td>
              <td>{canEdit && <div class="inline-actions">
                <form method="post" action={`/admin/buyers/${b.id}/password`} data-confirm={`${b.shop_name}: নতুন পাসওয়ার্ড বানাবেন? আগেরটা আর চলবে না।`}><button class="btn btn-sm">নতুন পাসওয়ার্ড</button></form>
                <form method="post" action={`/admin/buyers/${b.id}/status`}><input type="hidden" name="status" value={b.status === "active" ? "blocked" : "active"} /><button class="btn btn-sm">{b.status === "active" ? "বন্ধ করুন" : "চালু করুন"}</button></form>
              </div>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <div class="inline-actions" style="margin-top:12px">{pageNo > 1 && <a class="btn btn-sm" href={link(pageNo - 1)}>আগের পাতা</a>}{results.length > PER && <a class="btn btn-sm" href={link(pageNo + 1)}>পরের পাতা</a>}</div>
    </>);
  }));

  const canEdit = (c: Ctx) => c.var.admin?.role !== "orders";
  admin.post("/buyers/:id{[0-9]+}/status", guard(async (c) => {
    if (!canEdit(c)) return c.text("অনুমতি নেই", 403);
    const id = toInt(c.req.param("id"));
    const status = (await c.req.parseBody()).status === "blocked" ? "blocked" : "active";
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE buyers SET status = ? WHERE id = ?").bind(status, id),
      ...(status === "blocked" ? [c.env.DB.prepare("DELETE FROM buyer_sessions WHERE buyer_id = ?").bind(id)] : []),
    ]);
    flash(c, "ok", status === "blocked" ? "দোকানটা বন্ধ করা হয়েছে, আর দাম দেখতে বা অর্ডার দিতে পারবে না।" : "দোকানটা আবার চালু।");
    return c.redirect("/admin/buyers", 303);
  }));
  admin.post("/buyers/:id{[0-9]+}/password", guard(async (c) => {
    if (!canEdit(c)) return c.text("অনুমতি নেই", 403);
    const id = toInt(c.req.param("id"));
    const b = await c.env.DB.prepare("SELECT shop_name FROM buyers WHERE id = ?").bind(id).first<{ shop_name: string }>();
    if (!b) return c.redirect("/admin/buyers", 303);
    // ৮ অঙ্ক — ফোনে মুখে বলা যায়; লগইনে ১৫ মিনিটে ১০ বারের সীমা আছে
    const pass = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 90_000_000 + 10_000_000);
    await c.env.DB.batch([
      c.env.DB.prepare("UPDATE buyers SET password_hash = ? WHERE id = ?").bind(await hashPassword(pass), id),
      c.env.DB.prepare("DELETE FROM buyer_sessions WHERE buyer_id = ?").bind(id),
    ]);
    flash(c, "ok", `${b.shop_name}-এর নতুন পাসওয়ার্ড: ${pass} (এখনই দোকানদারকে জানিয়ে দিন, পরে আর দেখা যাবে না)`);
    return c.redirect("/admin/buyers", 303);
  }));

  admin.get("/wholesale", guard(async (c) => {
    const [{ results }, rules] = await Promise.all([c.env.DB.prepare("SELECT id, name, price, is_active, options_json FROM products ORDER BY sort_order, id LIMIT 500").all<RuleRow>(), allRules(c.env.DB)]);
    return render(c, "পাইকারি দাম", "wholesale", <>
      <PageHead title="পাইকারি দাম" desc="প্রতিটা পণ্যের সর্বনিম্ন পিস, দামের ধাপ আর রঙের ধরন। মূল দাম আর সাইজ পণ্যের পেজ থেকে বদলান।" actions={<a class="btn btn-primary" href="/admin/products/new">নতুন পণ্য</a>} />
      {!results.length ? (
        <div class="sa-card"><EmptyState icon="tag" title="এখনো কোনো পণ্য নেই" text="ব্রা, পেন্টি, নিকাব, মাস্ক, হাত মোজা, পা মোজা: ৬টা ক্যাটাগরি আর প্রতিটায় একটা নমুনা পণ্য বসিয়ে শুরু করতে পারেন। নমুনার দাম আসল নয়, পরে বদলে নিন।"
          action={<form method="post" action="/admin/wholesale/samples"><button class="btn btn-primary">নমুনা পণ্য বসান</button></form>} /></div>
      ) : results.map((p) => {
        const r = rules.get(p.id) ?? NO_RULE;
        const opts = parseOptions(p.options_json), ci = colorOption(opts);
        const mode: ColorMode = ci >= 0 ? "pick" : r.color;
        return (
          <form method="post" action={`/admin/wholesale/${p.id}`} class="sa-card" id={`p${p.id}`}>
            <div class="sa-card-head"><h2>{p.name} {!p.is_active && <Badge>বন্ধ</Badge>}</h2><a href={`/admin/products/${p.id}/edit`}>মূল দাম {taka(p.price)}</a></div>
            <div class="uk-grid">
              <label class="field"><span>সর্বনিম্ন পিস</span><input type="text" inputmode="numeric" name="moq" value={String(r.moq)} required /></label>
              {Array.from({ length: MAX_TIERS }, (_, i) => (
                <div class="field"><span>ধাপ {bn(i + 1)}: কত পিস থেকে, প্রতি পিস কত টাকা</span>
                  <div class="inline-actions"><input type="text" inputmode="numeric" name={`min${i}`} value={r.tiers[i] ? String(r.tiers[i]!.min) : ""} placeholder="পিস" aria-label="কত পিস থেকে" style="width:45%" /><input type="text" inputmode="numeric" name={`price${i}`} value={r.tiers[i] ? String(r.tiers[i]!.price) : ""} placeholder="৳" aria-label="প্রতি পিস দাম" style="width:45%" /></div>
                </div>
              ))}
              <label class="field"><span>রঙের ধরন</span><select name="color_mode">{COLOR_MODES.map((m) => <option value={m} selected={m === mode}>{MODE_LABEL[m]}</option>)}</select></label>
              <label class="field"><span>রঙের নাম, কমা দিয়ে</span><input type="text" name="colors" maxlength={400} value={(ci >= 0 ? opts[ci]!.values : r.colors).join(", ")} placeholder="কালো, স্কিন, মেরুন" /></label>
            </div>
            {ci >= 0 && <p class="muted small">এখন দোকানদার রং বেছে নেয়। র‍্যান্ডম বা এক রং করলে পণ্যে শুধু সাইজ থাকবে, আর সব রঙের স্টক সাইজ ধরে যোগ হবে।</p>}
            <button class="btn btn-primary">সেভ করুন</button>
          </form>
        );
      })}
    </>);
  }));

  admin.post("/wholesale/:id{[0-9]+}", guard(async (c) => {
    const id = toInt(c.req.param("id"));
    const back = `/admin/wholesale#p${id}`;
    const p = await c.env.DB.prepare("SELECT name, price, options_json FROM products WHERE id = ?").bind(id).first<{ name: string; price: number; options_json: string | null }>();
    if (!p) return c.redirect("/admin/wholesale", 303);
    const b = await c.req.parseBody();
    const fail = (t: string) => { flash(c, "error", `${p.name}: ${t}`); return c.redirect(back, 303); };
    const moq = digits(b.moq);
    if (moq < 1 || moq > 9999) return fail("সর্বনিম্ন পিস ১ থেকে ৯৯৯৯-এর মধ্যে দিন।");
    const tiers: Tier[] = [];
    for (let i = 0; i < MAX_TIERS; i++) {
      const a = str(b[`min${i}`], 10), z = str(b[`price${i}`], 10);
      if (!a && !z) continue;
      const min = digits(a), price = digits(z);
      if (min < 2 || price < 1) return fail(`ধাপ ${bn(i + 1)}-এ পিস আর দাম দুটোই ঠিকমতো লিখুন।`);
      tiers.push({ min, price });
    }
    tiers.sort((x, y) => x.min - y.min);
    for (let i = 0; i < tiers.length; i++) {
      if (i && tiers[i]!.min === tiers[i - 1]!.min) return fail(`${bn(tiers[i]!.min)} পিসের ধাপ দুবার আছে।`);
      if (tiers[i]!.price >= (i ? tiers[i - 1]!.price : p.price)) return fail(`${bn(tiers[i]!.min)} পিসের দাম (${taka(tiers[i]!.price)}) আগের ধাপের চেয়ে কম হতে হবে।`);
    }
    const opts = parseOptions(p.options_json), hasColor = colorOption(opts) >= 0;
    const mode = COLOR_MODES.find((m) => m === b.color_mode) ?? (hasColor ? "pick" : "random");
    const colors = parseColors(str(b.colors, 400));
    if (mode === "single" && colors.length !== 1) return fail("এক রঙের পণ্যে একটা রঙের নাম লিখুন।");
    if (mode === "pick" && !hasColor) return fail("রং বেছে নেওয়ার জন্য আগে পণ্যের পেজে \"রং\" নামে একটা অপশন যোগ করুন।");
    if (mode !== "pick" && hasColor) await dropColorOption(c.env.DB, id, opts);
    await c.env.DB.prepare(`INSERT INTO wholesale_rules (product_id, moq, tiers_json, color_mode, colors) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(product_id) DO UPDATE SET moq = excluded.moq, tiers_json = excluded.tiers_json, color_mode = excluded.color_mode, colors = excluded.colors`)
      .bind(id, moq, JSON.stringify(tiers), mode, colors.join(", ")).run();
    flash(c, "ok", `${p.name}: সেভ হয়েছে।`);
    return c.redirect(back, 303);
  }));

  admin.post("/wholesale/samples", guard(async (c) => {
    const db = c.env.DB;
    if (await db.prepare("SELECT 1 FROM products LIMIT 1").first()) { flash(c, "error", "আগেই পণ্য আছে, তাই নমুনা বসানো হয়নি।"); return c.redirect("/admin/wholesale", 303); }
    for (const [i, x] of SAMPLES.entries()) {
      const cat = (await db.prepare("SELECT id FROM categories WHERE name = ?").bind(x.cat).first<{ id: number }>())
        ?? (await db.prepare("INSERT INTO categories (name, sort_order) VALUES (?, ?) RETURNING id").bind(x.cat, i + 1).first<{ id: number }>());
      const p = await db.prepare("INSERT INTO products (category_id, name, slug, price, options_json, sort_order) VALUES (?, ?, ?, ?, ?, ?) RETURNING id")
        .bind(cat!.id, x.name, x.slug, x.price, JSON.stringify(x.options), i + 1).first<{ id: number }>();
      await syncVariants(db, p!.id, x.options);
      await db.prepare("INSERT OR REPLACE INTO wholesale_rules (product_id, moq, tiers_json, color_mode, colors) VALUES (?, ?, ?, ?, ?)").bind(p!.id, x.moq, JSON.stringify(x.tiers), x.colors ? "random" : "pick", x.colors ?? null).run();
    }
    flash(c, "ok", "৬টা ক্যাটাগরি আর ৬টা নমুনা পণ্য বসানো হয়েছে। আসল নাম, ছবি আর দাম বসিয়ে নিন।");
    return c.redirect("/admin/wholesale", 303);
  }));
}
