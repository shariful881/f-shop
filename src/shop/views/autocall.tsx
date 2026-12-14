/** দোকানের অটো কল প্যানেল: /admin/call — সেটিংস · নিজস্ব নম্বর · কলের তালিকা ও রিপোর্ট */
import type { Settings } from "../lib/settings";
import { bn, dhakaTime, taka } from "../lib/format";
import { Icon } from "./icons";
import { CALL_STATUS_LABEL, DEFAULT_SCRIPT, DEFAULT_SMS, RESULT_LABEL, TRANSFER_LINE, callCfg, callCharge, type CallJob, type VoicePlatform } from "../lib/autocall";

/** ভগ্নাংশসহ টাকা (রেট ০.৮০ ইত্যাদি) */
const rateTk = (n: number) => `৳${bn(String(Math.round(n * 100) / 100))}`;

export type CallTab = "settings" | "number" | "log";
export type VoiceNumber = { id: number; number: string | null; status: string; setup_fee: number; forward_to: string | null; note: string | null; requested_at: string; activated_at: string | null };
export type CallStats = { calls: number; answered: number; confirmed: number; cancelled: number; noAnswer: number; minutes: number; cost: number };
export type CallLogRow = CallJob & { order_no: string | null };

const GOOD = new Set(["confirmed", "key1", "transfer", "talked"]);
const BAD = new Set(["cancelled", "key2", "failed", "low_balance"]);
export const callPillClass = (r: string | null) => (r && GOOD.has(r) ? "pill-ok" : r && BAD.has(r) ? "pill-bad" : r === "queued" || r === "calling" ? "pill-info" : "");

const Tabs = ({ tab }: { tab: CallTab }) => (
  <div class="tabs">
    {([["settings", "সেটিংস"], ["number", "নিজস্ব নম্বর"], ["log", "কলের তালিকা ও রিপোর্ট"]] as const).map(([k, l]) => (
      <a href={`/admin/call${k === "settings" ? "" : `?tab=${k}`}`} class={tab === k ? "tab active" : "tab"}>{l}</a>
    ))}
  </div>
);

const Price = ({ v }: { v: VoicePlatform }) => (
  <div class="call-price">
    <div><small>প্রতি মিনিট</small><strong>{rateTk(v.rate)}</strong></div>
    <div><small>হিসাব হয়</small><strong>{bn(v.pulse)} সেকেন্ডের পালসে</strong></div>
    <div><small>৩০ সেকেন্ডের একটা কল</small><strong>≈ {taka(callCharge(v, 30))}</strong></div>
    <div><small>প্যানেল থেকে সরাসরি কল</small><strong>{rateTk(v.bridgeRate)}/মিনিট</strong></div>
    <div><small>না ধরলে</small><strong>খরচ নেই</strong></div>
  </div>
);

export const CallPage = (p: {
  tab: CallTab; s: Settings; v: VoicePlatform; ready: boolean; balance: number; phone: string;
  numbers: VoiceNumber[]; stats: CallStats; logs: CallLogRow[]; filter: string;
}) => {
  const cfg = callCfg(p.s);
  return (
    <>
      <h1>অটো কল</h1>
      <p class="muted">অর্ডার এলে ক্রেতার মোবাইলে নিজে থেকেই কল যাবে — <strong>১ চাপলে অর্ডার কনফার্ম</strong>, <strong>২ চাপলে বাতিল</strong>,
        চাইলে <strong>০ চাপলে আপনার নম্বরে কথা</strong>। ফেক অর্ডার আর কল করার সময় — দুটোই বাঁচে। খরচ কাটা হয় আপনার SellxBD ব্যালেন্স থেকে।</p>
      {!p.ready && <div class="alert alert-warn">অটো কল এখন SellxBD-তে চালু হয়নি — সেটিংস সেভ করে রাখতে পারেন, চালু হলেই কাজ শুরু হবে।</div>}
      {p.ready && p.v.mode === "test" && <div class="alert alert-info">এখন <strong>টেস্ট মোড</strong>: আসল কল যায় না, চার্জও হয় না। "কলের তালিকা" থেকে ক্রেতা কী চাপলো তা নিজে বেছে পুরো ব্যবস্থা দেখে নিন।</div>}
      {p.ready && p.balance < p.v.minBalance && <div class="alert alert-error">ব্যালেন্স {taka(p.balance)} — কমপক্ষে {taka(p.v.minBalance)} না থাকলে কল যাবে না। <a href="/admin/billing">রিচার্জ করুন</a></div>}
      <Tabs tab={p.tab} />

      {p.tab === "settings" && (
        <>
          <Price v={p.v} />
          <form method="post" action="/admin/call" class="admin-form">
            <label class="field inline-check call-switch"><input type="checkbox" name="call_on" value="1" checked={cfg.on} /> <strong>অটো কল চালু</strong></label>

            <h2>কাকে কল যাবে</h2>
            <div class="call-choices">
              {([["all", "সব নতুন অর্ডারে", "প্রতিটা অর্ডারে কল — সবচেয়ে নিরাপদ"],
                 ["cod", "শুধু ক্যাশ অন ডেলিভারি", "পুরো টাকা আগে দিলে কল লাগে না"],
                 ["risky", "শুধু সন্দেহের অর্ডারে", "ভালো রেকর্ডের ক্রেতা বাদ — খরচ কম"]] as const).map(([k, l, d]) => (
                <label class="call-choice"><input type="radio" name="call_who" value={k} checked={cfg.who === k} /><span><strong>{l}</strong><small>{d}</small></span></label>
              ))}
            </div>
            <div class="form-grid">
              <label class="field"><span>"ভালো রেকর্ড" মানে কুরিয়ারে সফলতা অন্তত (%)</span>
                <input type="number" name="call_risk_ratio" min="1" max="100" value={cfg.riskRatio} />
                <small class="muted">শুধু "সন্দেহের অর্ডারে" বাছলে কাজে লাগে। এই দোকান থেকে আগে ডেলিভারি নিয়েছেন এমন ক্রেতাও বাদ।</small></label>
            </div>

            <h2>কখন কল যাবে</h2>
            <div class="form-grid">
              <label class="field"><span>অর্ডারের কত মিনিট পর</span><input type="number" name="call_delay_min" min="0" max="120" value={cfg.delayMin} /></label>
              <label class="field"><span>কল শুরু (সকাল)</span><input type="time" name="call_start" value={cfg.start} /></label>
              <label class="field"><span>কল বন্ধ (রাত)</span><input type="time" name="call_end" value={cfg.end} /></label>
              <label class="field"><span>না ধরলে মোট কতবার কল</span>
                <select name="call_attempts">{[1, 2, 3].map((n) => <option value={n} selected={cfg.attempts === n}>{bn(n)} বার</option>)}</select></label>
              <label class="field"><span>দুই কলের মাঝে (মিনিট)</span><input type="number" name="call_gap_min" min="5" max="120" value={cfg.gapMin} /></label>
            </div>
            <p class="muted small">রাতে আসা অর্ডারে কল যাবে পরদিন সকালে, শুরুর সময়ে। সময় বাংলাদেশের।</p>

            <h2>কোন বোতামে কী হবে</h2>
            <div class="form-grid">
              <label class="field"><span>১ চাপলে</span>
                <select name="call_key1"><option value="confirm" selected={cfg.key1 === "confirm"}>অর্ডার কনফার্ম করবে</option><option value="note" selected={cfg.key1 === "note"}>শুধু লিখে রাখবে (আমি কনফার্ম করবো)</option></select></label>
              <label class="field"><span>২ চাপলে</span>
                <select name="call_key2"><option value="cancel" selected={cfg.key2 === "cancel"}>অর্ডার বাতিল করবে</option><option value="note" selected={cfg.key2 === "note"}>শুধু লিখে রাখবে (আমি দেখবো)</option></select></label>
            </div>
            <label class="field inline-check"><input type="checkbox" name="call_transfer" value="1" checked={p.s.call_transfer === "1"} /> ০ চাপলে কল আমার নম্বরে যাবে (ক্রেতা সরাসরি কথা বলতে পারবেন)</label>
            <div class="form-grid">
              <label class="field"><span>যে নম্বরে কল যাবে</span><input type="tel" name="call_transfer_to" value={p.s.call_transfer_to ?? ""} placeholder="01XXXXXXXXX" /></label>
            </div>

            <h2>ক্রেতা যা শুনবেন</h2>
            <label class="field"><span>কথা (বাংলায় পড়ে শোনানো হবে)</span>
              <textarea name="call_script" rows={3} maxlength={400} placeholder={DEFAULT_SCRIPT}>{p.s.call_script ?? ""}</textarea>
              <small class="muted">ফাঁকা রাখলে ওপরের লেখাটা যাবে। বসাতে পারেন: <code>{"{shop}"}</code> দোকানের নাম, <code>{"{amount}"}</code> ক্যাশ অন ডেলিভারির টাকা, <code>{"{order}"}</code> অর্ডার নম্বর।
                ০ চালু থাকলে শেষে যোগ হবে: "{TRANSFER_LINE.trim()}"</small></label>

            <h2>কেউ না ধরলে</h2>
            <label class="field inline-check"><input type="checkbox" name="call_sms_fallback" value="1" checked={cfg.smsFallback} /> শেষ কলেও না ধরলে SMS পাঠাবে {p.s.sms_enabled !== "1" && <small class="muted">(আগে <a href="/admin/sms">SMS চালু</a> করুন)</small>}</label>
            <label class="field"><span>SMS-এর লেখা</span><textarea name="call_sms_text" rows={2} maxlength={300} placeholder={DEFAULT_SMS}>{p.s.call_sms_text ?? ""}</textarea></label>
            <button class="btn btn-primary">সেভ করুন</button>
          </form>

          <form method="post" action="/admin/call/test" class="admin-form row-form">
            <h2>টেস্ট কল</h2>
            <p class="muted small">নিজের নম্বরে একটা কল দিয়ে শুনে নিন ক্রেতা কী শুনবেন{p.v.mode === "gateway" ? ` (খরচ সাধারণ কলের মতোই)` : ""}।</p>
            <input type="tel" name="phone" value={p.phone} placeholder="01XXXXXXXXX" required />
            <button class="btn btn-outline" disabled={!p.ready}>টেস্ট কল দিন</button>
          </form>
        </>
      )}

      {p.tab === "number" && <NumberTab {...p} />}
      {p.tab === "log" && <LogTab {...p} />}
    </>
  );
};

const NUM_STATUS: Record<string, [string, string]> = {
  requested: ["অপেক্ষায় — আমরা নম্বর ঠিক করছি", "pill-info"], active: ["চালু", "pill-ok"], rejected: ["বাতিল (টাকা ফেরত)", "pill-bad"], released: ["ছেড়ে দেওয়া", ""],
};

const NumberTab = (p: { v: VoicePlatform; numbers: VoiceNumber[]; balance: number; s: Settings }) => {
  const live = p.numbers.find((n) => n.status === "active");
  const pending = p.numbers.find((n) => n.status === "requested");
  return (
    <div class="admin-form">
      <h2>আপনার দোকানের নিজস্ব নম্বর</h2>
      <p class="muted">নিজস্ব নম্বর নিলে ক্রেতা অটো কলে <strong>আপনার দোকানের নম্বর</strong> দেখবেন। সেই নম্বরে ক্রেতা ফিরতি কল দিলে কল চলে যাবে আপনার মোবাইলে।
        নম্বর না নিলে SellxBD-র সাধারণ নম্বর থেকে কল যায়।</p>
      {live ? (
        <div class="call-number">
          <small>আপনার নম্বর</small><strong>{live.number}</strong>
          <span class="pill pill-ok">চালু</span>
          <p class="muted small">ফিরতি কল যায়: {live.forward_to || p.s.call_transfer_to || "—"} · চালু হয়েছে {live.activated_at ? dhakaTime(live.activated_at) : ""}</p>
        </div>
      ) : pending ? (
        <div class="alert alert-info">আবেদন পেয়েছি ({dhakaTime(pending.requested_at)})। সেটআপ ফি {taka(pending.setup_fee)} কাটা হয়েছে। সাধারণত ১–৩ কাজের দিনে নম্বর চালু হয় — হলে এখানে দেখাবে।
          নম্বর দিতে না পারলে পুরো টাকা ব্যালেন্সে ফেরত।</div>
      ) : (
        <form method="post" action="/admin/call/number" class="call-number-form">
          <div class="call-price">
            <div><small>এককালীন সেটআপ ফি</small><strong>{taka(p.v.setupFee)}</strong></div>
            <div><small>কলের রেট</small><strong>{rateTk(p.v.rate)}/মিনিট</strong></div>
          </div>
          <div class="form-grid">
            <label class="field"><span>ক্রেতা ফিরতি কল দিলে কোন নম্বরে যাবে</span><input type="tel" name="forward_to" value={p.s.call_transfer_to ?? ""} placeholder="01XXXXXXXXX" required /></label>
            <label class="field"><span>পছন্দ থাকলে লিখুন (ঐচ্ছিক)</span><input type="text" name="note" maxlength={200} placeholder="যেমন: শেষে 786 থাকলে ভালো" /></label>
          </div>
          <label class="field inline-check"><input type="checkbox" name="agree" value="1" required /> আমার ব্যালেন্স থেকে {taka(p.v.setupFee)} সেটআপ ফি কাটা হবে — বুঝেছি</label>
          <button class="btn btn-primary" disabled={p.balance < p.v.setupFee}>নম্বরের আবেদন করুন</button>
          {p.balance < p.v.setupFee && <p class="muted small">ব্যালেন্স {taka(p.balance)} — <a href="/admin/billing">রিচার্জ করুন</a></p>}
        </form>
      )}
      {p.numbers.length > 0 && (
        <>
          <h2>ইতিহাস</h2>
          <div class="table-wrap"><table class="table compact"><tbody>
            {p.numbers.map((n) => {
              const [l, cls] = NUM_STATUS[n.status] ?? [n.status, ""];
              return <tr><td>{n.number || "—"}</td><td><span class={`pill ${cls}`}>{l}</span></td><td>{taka(n.setup_fee)}</td><td><small>{dhakaTime(n.requested_at)}</small>{n.note && <><br /><small class="muted">{n.note}</small></>}</td></tr>;
            })}
          </tbody></table></div>
        </>
      )}
    </div>
  );
};

const FILTERS: [string, string][] = [["", "সব"], ["confirmed", "কনফার্ম"], ["cancelled", "বাতিল"], ["no_answer", "ধরেননি"], ["queued", "অপেক্ষায়"], ["bridge", "সরাসরি কল"], ["test", "টেস্ট"]];

const LogTab = (p: { v: VoicePlatform; stats: CallStats; logs: CallLogRow[]; filter: string }) => {
  const st = p.stats;
  const pct = (a: number) => (st.calls ? `${bn(Math.round((a / st.calls) * 100))}%` : "—");
  return (
    <>
      <p class="muted">গত ৩০ দিন</p>
      <div class="stat-grid">
        <div class="stat"><small>মোট কল</small><strong>{bn(st.calls)}</strong></div>
        <div class="stat good"><small>ধরেছেন</small><strong>{bn(st.answered)}</strong><small>{pct(st.answered)}</small></div>
        <div class="stat good"><small>১ চেপে কনফার্ম</small><strong>{bn(st.confirmed)}</strong></div>
        <div class="stat bad"><small>২ চেপে বাতিল</small><strong>{bn(st.cancelled)}</strong></div>
        <div class="stat"><small>ধরেননি / ব্যস্ত</small><strong>{bn(st.noAnswer)}</strong></div>
        <div class="stat"><small>মোট মিনিট · খরচ</small><strong>{bn(st.minutes)} · {taka(st.cost)}</strong></div>
      </div>
      <div class="tabs">{FILTERS.map(([k, l]) => <a href={`/admin/call?tab=log${k ? `&f=${k}` : ""}`} class={p.filter === k ? "tab active" : "tab"}>{l}</a>)}</div>
      {!p.logs.length ? <p class="muted">এখনো কোনো কল নেই।</p> : (
        <div class="table-wrap">
          <table class="table compact call-log">
            <thead><tr><th>সময়</th><th>অর্ডার / নম্বর</th><th>ফলাফল</th><th>সময়কাল · খরচ</th></tr></thead>
            <tbody>
              {p.logs.map((j) => {
                const key = j.status === "done" || j.status === "cancelled" ? j.result ?? j.status : j.status;
                return (
                  <tr>
                    <td><small>{dhakaTime(j.status === "queued" ? j.due_at : j.updated_at)}</small><br /><small class="muted">{j.kind === "test" ? "টেস্ট" : j.kind === "bridge" ? `সরাসরি কল${j.agent_name ? ` · ${j.agent_name}` : ""}` : `${bn(j.attempt)} নম্বর চেষ্টা`}</small></td>
                    <td>{j.order_id ? <a href={`/admin/orders/${j.order_id}`}>{j.order_no ?? `#${j.order_id}`}</a> : "—"}<br /><small>{j.phone}</small></td>
                    <td>
                      <span class={`pill ${callPillClass(key)}`}>{j.status === "cancelled" ? "দরকার হয়নি (আগেই কনফার্ম/বাতিল)" : CALL_STATUS_LABEL[key] ?? key}</span>
                      {j.error && <details><summary>কারণ</summary><pre class="pre">{j.error}</pre></details>}
                      {j.status === "calling" && p.v.mode === "test" && <SimButtons id={j.id} bridge={j.kind === "bridge"} />}
                    </td>
                    <td>{j.duration_sec ? `${bn(j.duration_sec)} সে.` : "—"}{j.charge ? <> · {taka(j.charge)}</> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
};

export { RESULT_LABEL };

/** অর্ডারের পাতা: প্যানেল থেকে সরাসরি কল + এই অর্ডারের সব কল (অটো আর সরাসরি) */
export type OrderCalls = { jobs: CallLogRow[]; ready: boolean; test: boolean; agent: string; rate: number; isOwner: boolean };
export const OrderCallPanel = ({ orderId, phone, c }: { orderId: number; phone: string; c: OrderCalls }) => (
  <section class="panel oc-calls" id="calls">
    <h2>কল</h2>
    {c.ready ? (
      <form method="post" action={`/admin/orders/${orderId}/call-direct`} class="oc-direct admin-form">
        <p class="muted small">বোতাম চাপলে আগে <strong>আপনার মোবাইলে</strong> কল আসবে — ধরলেই {phone} নম্বরে ক্রেতার সাথে যুক্ত হবেন। ক্রেতা দেখবেন দোকানের নম্বর, আপনার ব্যক্তিগত নম্বর নয়।
          খরচ {rateTk(c.rate)}/মিনিট, ব্যালেন্স থেকে।</p>
        <div class="oc-direct-row">
          <input type="tel" name="agent" value={c.agent} placeholder="আপনার মোবাইল 01XXXXXXXXX" required aria-label="আপনার মোবাইল" />
          <button class="btn btn-primary"><Icon name="phone" size="sm" /> প্যানেল থেকে কল দিন</button>
        </div>
      </form>
    ) : <p class="muted small">প্যানেল থেকে কল এখনো চালু হয়নি{c.isOwner ? <> — <a href="/admin/call">অটো কল</a> দেখুন</> : null}।</p>}
    {c.jobs.length > 0 && (
      <ul class="oc-call-list">
        {c.jobs.map((j) => {
          const key = j.status === "done" ? j.result ?? "" : j.status === "cancelled" ? "cancelled_job" : j.status;
          return (
            <li>
              <small class="muted">{dhakaTime(j.updated_at)} · {j.kind === "bridge" ? `সরাসরি কল${j.agent_name ? ` (${j.agent_name})` : ""}` : `অটো কল · ${bn(j.attempt)} নম্বর চেষ্টা`}</small>
              <span class={`pill ${callPillClass(key)}`}>{key === "cancelled_job" ? "দরকার হয়নি" : CALL_STATUS_LABEL[key] ?? key}</span>
              {j.duration_sec ? <small>{bn(j.duration_sec)} সে.{j.charge ? ` · ${taka(j.charge)}` : ""}</small> : null}
              {j.status === "calling" && c.test && <SimButtons id={j.id} bridge={j.kind === "bridge"} />}
            </li>
          );
        })}
      </ul>
    )}
  </section>
);

/** টেস্ট মোড: ক্রেতা (বা দোকানদার) কী করলেন তা নিজে বেছে দেখা */
export const SimButtons = ({ id, bridge }: { id: number; bridge?: boolean }) => (
  <form method="post" action={`/admin/orders/call-sim/${id}`} class="call-sim">
    <small class="muted">টেস্ট: {bridge ? "কলটা কেমন হলো?" : "ক্রেতা কী করলেন?"}</small>
    {bridge ? (
      <>
        <button name="r" value="talk" class="btn btn-sm btn-outline">কথা হলো</button>
        <button name="r" value="agent_no_answer" class="btn btn-sm btn-outline">আমি ধরিনি</button>
        <button name="r" value="no_answer" class="btn btn-sm btn-outline">ক্রেতা ধরেননি</button>
      </>
    ) : (
      <>
        <button name="r" value="1" class="btn btn-sm btn-outline">১ চাপলেন</button>
        <button name="r" value="2" class="btn btn-sm btn-outline">২ চাপলেন</button>
        <button name="r" value="0" class="btn btn-sm btn-outline">০ চাপলেন</button>
        <button name="r" value="none" class="btn btn-sm btn-outline">ধরলেন, চাপলেন না</button>
        <button name="r" value="no_answer" class="btn btn-sm btn-outline">ধরলেন না</button>
      </>
    )}
  </form>
);
