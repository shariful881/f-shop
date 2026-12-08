/**
 * বিলিং পেজের উপরের অংশ: এখনকার প্ল্যান, এই মাসে কত অর্ডার হলো, প্ল্যান বদলানো।
 */
import type { BillingShop } from "../../platform/billing";
import { storageLabel, CYCLES, cyclePrice, FIRST_PLAN, PAID_KEYS, PLAN_KEYS, type Plan, type PlanKey } from "../../platform/plans";
import { bn, dhakaTime, taka } from "../lib/format";
import { Icon } from "./icons";
import { toInt } from "../lib/http";

const CYCLE_LABEL: Record<number, string> = { 1: "মাসিক", 6: "৬ মাস (১০% ছাড়)", 12: "১ বছর (১৫% ছাড়)" };
const extraLabel = (p: Plan) => `${bn(p.extra)} টাকা/অর্ডার`;

export const PlanPanel = (p: { plans: Record<PlanKey, Plan>; oldPrices?: boolean; oldUntil?: string; shop: BillingShop; trial: boolean; staffFee: number; settings: Record<string, string> }) => {
  const cur = p.plans[(PLAN_KEYS as string[]).includes(p.shop.plan) ? (p.shop.plan as PlanKey) : "free"];
  const nextPlan = p.shop.plan_next && (PAID_KEYS as string[]).includes(p.shop.plan_next) ? p.plans[p.shop.plan_next as PlanKey] : null;
  // প্যাকেজ চালু নেই (ফ্রি প্ল্যান বন্ধ, ৩ ডিসেম্বর ২০২৬): নতুন দোকান বা বিল না দেওয়া দোকান
  const none = !p.trial && cur.key === "free";
  const pick: PlanKey = none ? (nextPlan?.key ?? FIRST_PLAN) : cur.key;
  const need = none ? cyclePrice(p.plans[pick].price, p.shop.cycle_next || 1) : 0;
  return (
    <section class="panel plan-panel">
      <div class="plan-head">
        <div>
          {none ? (
            <>
              <small class="muted">এখনকার প্যাকেজ</small>
              <h2>কোনো প্যাকেজ চালু নেই</h2>
              <p class="plan-note"><Icon name="info" size="sm" /> দোকানে অর্ডার নিতে একটা প্যাকেজ লাগবে। নিচে বিকাশ/নগদে {taka(Math.max(0, need - p.shop.balance))} রিচার্জ করুন{p.shop.balance > 0 ? ` (ব্যালেন্সে আছে ${taka(p.shop.balance)})` : ""} — টাকা যাচাই হলেই "{p.plans[pick].name}" প্যাকেজ নিজে থেকে চালু হবে। বছরের প্যাকেজ নিলে SellxBD টিম দোকানের সেটআপ (৫টা পণ্য, লোগো, ব্যানার, একটা ল্যান্ডিং পেজ) ফ্রিতে করে দেবে; মাসিকে আমাদের দিয়ে করাতে চাইলে একবারের সেটআপ ফি {taka(toInt(p.settings.setup_fee ?? "999", 999))}।</p>
            </>
          ) : (
            <>
              <small class="muted">{p.trial ? "ট্রায়ালের পরে চালু হবে" : "এখনকার প্ল্যান"}</small>
              <h2>{cur.name} <span class="muted">— {taka(cur.price)}/মাস</span></h2>
            </>
          )}
          {!p.trial && p.shop.next_bill_at && <p class="muted">পরের বিল: {dhakaTime(p.shop.next_bill_at)}{p.shop.cycle_months > 1 ? ` · ${bn(p.shop.cycle_months)} মাসের প্যাক` : ""}</p>}
          {p.oldPrices && <p class="plan-note"><Icon name="info" size="sm" /> আপনার দোকান {p.oldUntil ? dhakaTime(p.oldUntil).split(",")[0] : "৩০ দিন"} পর্যন্ত আগের দামে চলছে। তারপর নতুন দাম: প্যাকেজে প্রতি অর্ডার ৳২–৩, সীমার পরে ৳৩–৫।</p>}
          {nextPlan && !none && <p class="plan-note"><Icon name="info" size="sm" /> পরের বিলের দিন থেকে "{nextPlan.name}" {(p.shop.cycle_next ?? 1) > 1 ? `${bn(p.shop.cycle_next!)} মাসের প্যাক` : "মাসিক"} চালু হবে। মত বদলালে এখনকার প্ল্যান আবার বাছুন।</p>}
        </div>
      </div>
      <form method="post" action="/admin/billing/plan" class="plan-form" data-confirm="প্ল্যান বদলাবেন? বড় প্ল্যান বা লম্বা মেয়াদে গেলে এখনই চালু হবে — আগের প্ল্যানের না-ব্যবহৃত টাকা বাদ যাবে, বেশি থাকলে ব্যালেন্সে ফেরত যাবে। ছোট প্ল্যান বা ছোট মেয়াদ চালু হবে পরের বিলের দিন।">
        <div class="plan-cards">
          {PAID_KEYS.map((k) => {
            const pl = p.plans[k];
            return (
              <label class={`plan-card${k === cur.key ? " current" : ""}${k === "grow" ? " popular" : ""}`}>
                <input type="radio" name="plan" value={k} checked={k === pick} />
                {k === "grow" && <span class="plan-pop">জনপ্রিয়</span>}
                <b>{pl.name}</b>
                <span class="plan-price">{taka(pl.price)}<small>/মাস</small></span>
                <span>মাসে {bn(pl.orders)}টা অর্ডার</span>
                <small class="muted">এর বেশি হলে {extraLabel(pl)}</small>
                <small class="muted">{pl.staff ? `মালিক + ${bn(pl.staff)} জন স্টাফ` : "শুধু মালিক"} · {pl.domain ? "নিজের ডোমেইন" : "ফ্রি সাবডোমেইন"} · ছবি {storageLabel(pl.storage)}</small>
              </label>
            );
          })}
        </div>
        <div class="plan-cycle">
          <span>কত দিনের জন্য:</span>
          {CYCLES.map((m) => <label><input type="radio" name="months" value={String(m)} checked={m === ((none ? p.shop.cycle_next : p.shop.cycle_months) || 1)} /> {CYCLE_LABEL[m]}</label>)}
        </div>
        <p class="muted small">
          বাৎসরিকে {taka(cyclePrice(p.plans.grow.price, 12))} দিলে "বাড়ন্ত" পুরো বছর চলে। প্ল্যানের বাইরে প্রতি স্টাফ {taka(p.staffFee)}/মাস।
          ফেক বা বাতিল অর্ডার গোনা হয় না। বিলের দিন ব্যালেন্সে প্যাকেজের টাকা না থাকলে কয়েক দিন সময় পাবেন, তারপর রিচার্জ না হওয়া পর্যন্ত নতুন অর্ডার বন্ধ থাকবে।
        </p>
        <button class="btn btn-primary">{none ? "প্যাকেজ চালু করুন" : "প্ল্যান সেভ করুন"}</button>
      </form>
    </section>
  );
};
