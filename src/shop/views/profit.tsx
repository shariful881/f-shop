/**
 * লাভের হিসাব — বিক্রি থেকে কোথায় কত গেল, আর হাতে কত থাকল।
 * নকশা রিপোর্ট পাতার মতো (`.rp-*`), নিজের অংশ `.pf-*`।
 */
import { bn, taka } from "../lib/format";
import type { ProfitReport } from "../lib/profit";
import { Icon } from "./icons";
import { EmptyState } from "./ui";

const pctN = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);
const pct = (a: number, b: number) => (b > 0 ? `${bn(pctN(a, b))}%` : "—");
const signed = (n: number) => `${n < 0 ? "-" : ""}${taka(Math.abs(n))}`;

export const ProfitPage = ({ r }: { r: ProfitReport }) => {
  const q = (k: string) => `/admin/profit?range=${k}`;
  const dmy = (d: string) => bn(d.split("-").reverse().join("/"));
  const cost = r.revenue - r.net;
  const rows: { key: string; label: string; v: number; hint?: string; warn?: boolean }[] = [
    { key: "cogs", label: "ক্রয়মূল্য (পণ্যের দাম)", v: r.cogs, hint: r.noCost ? `${bn(r.noCost)}টা পণ্যের ক্রয়মূল্য দেওয়া নেই — ০ ধরা হয়েছে` : undefined, warn: r.noCost > 0 },
    { key: "ship", label: "কুরিয়ার খরচ", v: r.shipping, hint: `${bn(r.sold + r.returned)}টা পার্সেল (ফেরতসহ)` },
    { key: "ret", label: "ফেরতের খরচ", v: r.returnLoss, hint: `${bn(r.returned)}টা ফেরত` },
    { key: "cod", label: "COD চার্জ", v: r.cod, hint: `বিক্রির ${bn(r.costs.codPct)}%` },
    { key: "ads", label: "অ্যাড খরচ", v: r.ads, hint: "অ্যাড ও ক্যাটালগে লেখা" },
  ];
  const empty = r.revenue === 0 && r.ads === 0;
  return (
    <div class="rp pf">
      <div class="rp-head">
        <h1>লাভের হিসাব</h1>
        <nav class="rp-range" aria-label="সময়">
          {[["today", "আজ"], ["7", "৭ দিন"], ["30", "৩০ দিন"]].map(([k, l]) => <a href={q(k!)} class={r.range.key === k ? "active" : ""}>{l}</a>)}
        </nav>
      </div>
      <details class="rp-custom" open={r.range.key === "custom"}>
        <summary><Icon name="clock" size="sm" /> {r.range.label}: <b>{dmy(r.range.from)} — {dmy(r.range.to)}</b> <span class="rp-change">তারিখ বদলান</span></summary>
        <form method="get" action="/admin/profit" class="rp-dates">
          <input type="hidden" name="range" value="custom" />
          <label>থেকে<input type="date" name="from" value={r.range.from} /></label>
          <label>পর্যন্ত<input type="date" name="to" value={r.range.to} /></label>
          <button class="btn btn-primary">দেখুন</button>
        </form>
      </details>
      <p class="rp-note pf-note">অর্ডারের দিন ধরে, শুধু কনফার্ম আর শিপড অর্ডার (ফেরত বাদ)। বিক্রি থেকে ক্রয়মূল্য, কুরিয়ার, ফেরত, COD চার্জ আর অ্যাড খরচ বাদ দিয়ে হাতে কত থাকল।</p>

      <section class={`rp-hero pf-hero${r.net < 0 ? " loss" : ""}`}>
        <div class="rp-hero-main">
          <small>নিট লাভ</small>
          <strong>{signed(r.net)}</strong>
          <span>{taka(r.revenue)} বিক্রি থেকে · বিক্রির {pct(r.net, r.revenue)}</span>
        </div>
        <div class="rp-hero-side">
          <small>প্রতি অর্ডারে</small>
          <strong>{r.sold ? signed(Math.round(r.net / r.sold)) : "—"}</strong>
        </div>
      </section>

      <div class="rp-kpis">
        <div class="rp-kpi"><small>বিক্রি</small><strong>{taka(r.revenue)}</strong><em>{bn(r.sold)}টা অর্ডার</em></div>
        <div class="rp-kpi"><small>মোট খরচ</small><strong>{taka(cost)}</strong><em>বিক্রির {pct(cost, r.revenue)}</em></div>
        <div class="rp-kpi"><small>অ্যাড খরচ</small><strong>{taka(r.ads)}</strong><em>{r.sold && r.ads ? `প্রতি অর্ডারে ${taka(Math.round(r.ads / r.sold))}` : "অ্যাড ও ক্যাটালগে লেখা"}</em></div>
        <div class={`rp-kpi${r.returned > 0 ? " bad" : ""}`}><small>ফেরত</small><strong>{bn(r.returned)}টা</strong><em>খরচ {taka(r.returnLoss)}</em></div>
      </div>

      {empty ? (
        <section class="rp-card"><EmptyState icon="chart-column" title="এই সময়ে কোনো বিক্রি নেই" text="অর্ডার কনফার্ম হলে এখানে লাভের হিসাব দেখাবে।" /></section>
      ) : (
        <section class="rp-card">
          <h2>টাকা কোথায় গেল</h2>
          {r.revenue > 0 && (
            <div class="rp-stack pf-stack" aria-hidden="true">
              {rows.map((x) => x.v > 0 && <i class={`pf-${x.key}`} style={`width:${pctN(x.v, r.revenue)}%`} />)}
              {r.net > 0 && <i class="pf-net" style={`width:${pctN(r.net, r.revenue)}%`} />}
            </div>
          )}
          <div class="rp-list pf-flow">
            <div class="rp-row pf-in">
              <span class="pf-l"><b>বিক্রি</b><small>পণ্য {taka(r.productSales)} + ডেলিভারি চার্জ {taka(r.deliveryIn)}</small></span>
              <b class="rp-num">{taka(r.revenue)}</b>
            </div>
            {rows.map((x) => (
              <div class="rp-row">
                <span class="pf-l"><span class="rp-dot-l"><i class={`pf-${x.key}`} /> {x.label}</span>{x.hint && <small class={x.warn ? "pf-warn" : ""}>{x.hint}</small>}</span>
                <span class="pf-r"><b class={x.v ? "pf-minus" : "pf-zero"}>{x.v ? `-${taka(x.v)}` : "৳০"}</b><small>{pct(x.v, r.revenue)}</small></span>
              </div>
            ))}
            <div class={`rp-row pf-total${r.net < 0 ? " loss" : ""}`}>
              <span class="rp-dot-l"><i class="pf-net" /> <b>নিট লাভ</b></span>
              <b class="rp-num">{signed(r.net)}</b>
            </div>
          </div>
        </section>
      )}

      {r.products.length > 0 && (
        <section class="rp-card">
          <h2>পণ্য ধরে লাভ</h2>
          <div class="rp-list">
            {r.products.map((p) => {
              const gross = p.sales - p.cogs;
              const after = gross - p.ads;
              return (
                <div class="pf-prod">
                  <div class="rp-row">
                    <span class="pf-pname">{p.name}</span>
                    <span class={`pf-after${after < 0 ? " loss" : ""}`}><small>অ্যাডের পরে</small><b>{signed(after)}</b></span>
                  </div>
                  <div class="pf-nums">
                    <span><small>বিক্রি</small><b>{bn(p.units)}টা · {taka(p.sales)}</b></span>
                    <span><small>ক্রয়মূল্য</small><b>{taka(p.cogs)}</b></span>
                    <span><small>মোটা লাভ</small><b>{taka(gross)} <em>({pct(gross, p.sales)})</em></b></span>
                    <span><small>অ্যাড</small><b>{p.ads ? taka(p.ads) : "—"}</b></span>
                  </div>
                  {p.noCost > 0 && <small class="pf-warn">ক্রয়মূল্য দেওয়া নেই — পণ্যের পাতা বা ইনভেন্টরি থেকে দিন</small>}
                </div>
              );
            })}
          </div>
          <p class="rp-note pf-foot">মোটা লাভ = বিক্রির টাকা − ক্রয়মূল্য। কুরিয়ার আর COD খরচ পুরো দোকানের হিসাবে ধরা, পণ্যে ভাগ করা হয়নি।</p>
        </section>
      )}

      <details class="rp-card pf-costs">
        <summary>
          <span><b>আপনার খরচের হিসাব</b><small>ঢাকার ভিতরে {taka(r.costs.shipInside)} · বাইরে {taka(r.costs.shipOutside)} · ফেরত {taka(r.costs.returnCost)} · COD {bn(r.costs.codPct)}%</small></span>
          <span class="rp-change">বদলান</span>
        </summary>
        <p class="rp-note">কুরিয়ার আপনার কাছ থেকে যা কাটে সেটা দিন — তাহলে লাভ ঠিক আসবে।</p>
        <form method="post" action="/admin/profit/settings" class="pf-form">
          <label>ঢাকার ভিতরে প্রতি পার্সেল (৳)<input type="number" name="profit_ship_inside" min="0" value={String(r.costs.shipInside)} /></label>
          <label>ঢাকার বাইরে প্রতি পার্সেল (৳)<input type="number" name="profit_ship_outside" min="0" value={String(r.costs.shipOutside)} /></label>
          <label>ফেরত এলে বাড়তি খরচ (৳)<input type="number" name="profit_return_cost" min="0" value={String(r.costs.returnCost)} /></label>
          <label>COD চার্জ (%)<input type="number" name="profit_cod_pct" min="0" max="10" step="0.1" value={String(r.costs.codPct)} /></label>
          <button class="btn btn-primary">সেভ করুন</button>
        </form>
      </details>
    </div>
  );
};
