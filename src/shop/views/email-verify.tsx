import type { Child } from "hono/jsx";
import { ASSET_VERSION } from "./layout";
import { Icon } from "./icons";

/** সাইনআপের পরের পুরো-স্ক্রিন পাতা (সাইডবার ছাড়া) — নিজের ছোট JS: /js/verify-email.js */
const Shell = (p: { title: string; children?: Child; refresh?: string }) => (
  <html lang="bn">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="robots" content="noindex" />
      {p.refresh ? <meta http-equiv="refresh" content={`6;url=${p.refresh}`} /> : null}
      <title>{p.title} — SellxBD</title>
      <link rel="stylesheet" href={`/css/app.css?v=${ASSET_VERSION}`} />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="" />
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap" />
      <link rel="stylesheet" href={`/css/verify-email.css?v=${ASSET_VERSION}`} />
    </head>
    <body class="ve-body">
      <main class="ve-wrap">{p.children}</main>
      <script src={`/js/verify-email.js?v=${ASSET_VERSION}`} defer />
    </body>
  </html>
);

const Brand = () => (
  <div class="ve-brand"><span class="ve-mark">S</span><span>Sell<b>x</b>BD</span></div>
);

/** ইমেইলে আসা ৬ অঙ্কের কোড লেখার পাতা */
export const EmailCodeScreen = (p: { email: string; shopName: string; error?: string; notice?: string; emailReady: boolean; support?: string }) => (
  <Shell title="ইমেইল যাচাই">
    <div class="ve-card" data-ve-poll="/admin/verify-email/status" data-ve-done="/admin/verify-email/done">
      <Brand />
      <div class="ve-env" aria-hidden="true">
        <span class="ve-env-ico"><Icon name="mail" /></span>
        <span class="ve-env-dot" />
      </div>
      <h1>ইমেইল যাচাই করুন</h1>
      <p class="ve-lead">আপনার দোকান <b>{p.shopName}</b> তৈরি হয়ে গেছে! চালু করতে শেষ ধাপ — <b class="ve-mail">{p.email}</b>-এ একটা <b>৬ অঙ্কের কোড</b> পাঠানো হয়েছে।</p>

      {p.error && <div class="ve-alert ve-alert-err" role="alert">{p.error}</div>}
      {p.notice && <div class="ve-alert ve-alert-ok" role="status">{p.notice}</div>}

      <form method="post" action="/admin/verify-email" class="ve-form" data-ve-form>
        <label class="ve-label" for="ve-code">ইমেইলে আসা কোডটা লিখুন</label>
        <div class="ve-otp" data-ve-otp>
          <input id="ve-code" name="code" class="ve-otp-input" inputmode="numeric" autocomplete="one-time-code" maxlength={6}
            pattern="[0-9০-৯]{6}" required autofocus aria-describedby="ve-help" />
          <div class="ve-boxes" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5].map(() => <span class="ve-box" />)}
          </div>
        </div>
        <button class="ve-btn"><Icon name="check" size="sm" /> যাচাই করুন</button>
      </form>
      <p id="ve-help" class="ve-help">ইমেইলের <b>"ইমেইল যাচাই করুন"</b> বাটনে চাপলেও হবে — এই পাতা নিজেই বুঝে নেবে।</p>

      <div class="ve-foot">
        {p.emailReady ? (
          <form method="post" action="/admin/verify-email/resend" class="ve-resend">
            <span>কোড পাননি? স্প্যাম/প্রমোশন ফোল্ডারও দেখুন।</span>
            <button class="ve-link" data-ve-resend><Icon name="send" size="sm" /> <span data-ve-resend-label>আবার পাঠান</span></button>
          </form>
        ) : <p class="ve-help">ইমেইল পাঠানোর ব্যবস্থা এখনো চালু হয়নি — SellxBD সাপোর্টে জানান।</p>}
        <p class="ve-help">ইমেইল ভুল দিয়েছেন?{p.support ? <> <a href={`tel:${p.support}`}>{p.support}</a> নম্বরে</> : " SellxBD সাপোর্টে"} জানান — ঠিক করে দেওয়া হবে।</p>
        <a href="/admin" class="ve-skip">পরে যাচাই করব — এখন ড্যাশবোর্ডে যাই →</a>
      </div>
    </div>
  </Shell>
);

/** যাচাইয়ের পর ৩ ধাপের অ্যানিমেশন, তারপর ড্যাশবোর্ড */
export const VerifiedScreen = (p: { shopName: string; next: string }) => (
  <Shell title="যাচাই হয়েছে" refresh={p.next}>
    <div class="ve-card ve-done" data-ve-go={p.next}>
      <div class="ve-confetti" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => (
        <i class={`c${i % 6}`} style={`--x:${(i * 37) % 100}%;--y:${-10 - ((i * 53) % 60)}px;--d:${(2.2 + ((i * 7) % 10) / 10).toFixed(1)}s;--w:${(0.3 + ((i * 11) % 9) / 10).toFixed(1)}s;--dx:${((i * 29) % 80) - 40}px;--r:${360 + ((i * 47) % 360)}deg`} />
      ))}</div>
      <Brand />
      <div class="ve-burst" aria-hidden="true">
        <svg viewBox="0 0 52 52" class="ve-check"><circle cx="26" cy="26" r="24" /><path d="M15 27 l7 7 l15 -16" /></svg>
      </div>
      <h1>অভিনন্দন! 🎉</h1>
      <p class="ve-lead"><b>{p.shopName}</b> এখন প্রস্তুত হচ্ছে…</p>
      <ol class="ve-steps">
        <li class="s1"><span class="ve-dot"><Icon name="mail" size="sm" /></span><span><b>ইমেইল যাচাই হয়েছে</b><small>আপনার অ্যাকাউন্ট নিরাপদ</small></span></li>
        <li class="s2"><span class="ve-dot"><Icon name="store" size="sm" /></span><span><b>দোকান চালু হচ্ছে</b><small>পণ্য, থিম আর পেজ সাজানো</small></span></li>
        <li class="s3"><span class="ve-dot"><Icon name="layout-dashboard" size="sm" /></span><span><b>সব তৈরি!</b><small>ড্যাশবোর্ড খুলছে…</small></span></li>
      </ol>
      <div class="ve-bar"><i /></div>
      <a href={p.next} class="ve-btn ve-go">ড্যাশবোর্ডে যান →</a>
    </div>
  </Shell>
);
