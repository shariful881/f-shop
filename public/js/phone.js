/*
 * প্যানেলের ফোন — ব্রাউজার থেকে ক্রেতাকে কল, নিজস্ব নম্বরে আসা কল ধরা, কল চলার সময় ক্রেতার সব তথ্য।
 * আসল মোডে JsSIP (SIP over WebSocket) দিয়ে প্রোভাইডারের সাথে; টেস্ট মোডে কল সাজিয়ে দেখায়।
 */
(function () {
  "use strict";
  if (!document.body || !document.body.classList.contains("shop-admin")) return;

  var cfg = null, ua = null, call = null, ringer = null, pinger = null, timer = null;

  function post(url, data) {
    return fetch(url, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(data || {}) })
      .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
      .catch(function () { return { ok: false, message: "নেটওয়ার্ক সমস্যা" }; });
  }
  var BN = "০১২৩৪৫৬৭৮৯";
  function bn(s) { return String(s).replace(/[0-9]/g, function (d) { return BN[d]; }); }
  function clock(sec) { var m = Math.floor(sec / 60), s = sec % 60; return bn((m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function clean(n) { return String(n || "").replace(/[০-৯]/g, function (d) { return BN.indexOf(d); }).replace(/[^\d+]/g, ""); }

  var ICON = {
    phone: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/></svg>',
    pad: '<svg class="ic ic-pad" viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="5" r="1.6"/><circle cx="12" cy="5" r="1.6"/><circle cx="18" cy="5" r="1.6"/><circle cx="6" cy="11" r="1.6"/><circle cx="12" cy="11" r="1.6"/><circle cx="18" cy="11" r="1.6"/><circle cx="6" cy="17" r="1.6"/><circle cx="12" cy="17" r="1.6"/><circle cx="18" cy="17" r="1.6"/><circle cx="12" cy="22" r="1.4"/></svg>',
    end: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(135deg)"><path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/></svg>',
    mic: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><path d="M12 18v4"/></svg>',
    info: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
    back: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><path d="m18 9-6 6"/><path d="m12 9 6 6"/></svg>',
  };

  /* ---------- UI ---------- */
  var root = el("div", "wp");
  root.innerHTML =
    '<button type="button" class="wp-fab" aria-label="ডায়াল প্যাড" title="ডায়াল প্যাড">' + ICON.pad + '<span class="wp-fab-dot" hidden></span></button>' +
    '<section class="wp-panel" hidden aria-label="ফোন">' +
    '  <header class="wp-head"><b>ফোন</b><small class="wp-line"></small><button type="button" class="wp-x" aria-label="বন্ধ">✕</button></header>' +
    '  <div class="wp-dial">' +
    '    <div class="wp-num"><input type="tel" inputmode="tel" class="wp-input" placeholder="নম্বর লিখুন" aria-label="নম্বর"/><button type="button" class="wp-bs" aria-label="মুছুন">' + ICON.back + '</button></div>' +
    '    <div class="wp-keys"></div>' +
    '    <button type="button" class="wp-call">' + ICON.phone + ' কল করুন</button>' +
    '    <button type="button" class="wp-test-in" hidden>টেস্ট: নম্বরটা থেকে কল আসছে</button>' +
    '    <p class="wp-msg" hidden></p>' +
    '  </div>' +
    '  <div class="wp-live" hidden>' +
    '    <div class="wp-who"><span class="wp-dir"></span><strong class="wp-name"></strong><span class="wp-number"></span><span class="wp-state"></span></div>' +
    '    <div class="wp-in-actions" hidden><button type="button" class="wp-answer">' + ICON.phone + ' ধরুন</button><button type="button" class="wp-reject">' + ICON.end + ' কেটে দিন</button></div>' +
    '    <div class="wp-actions"><button type="button" class="wp-mute">' + ICON.mic + '<span>মিউট</span></button><button type="button" class="wp-kp">' + ICON.pad + '<span>কি-প্যাড</span></button><button type="button" class="wp-info">' + ICON.info + '<span>বিস্তারিত</span></button></div>' +
    '    <div class="wp-keys wp-dtmf" hidden></div>' +
    '    <a class="wp-order" target="_blank" rel="noopener" hidden>অর্ডার খুলুন ↗</a>' +
    '    <button type="button" class="wp-hang">' + ICON.end + ' কল শেষ</button>' +
    '  </div>' +
    '</section>' +
    '<dialog class="wp-dlg" aria-label="ক্রেতার তথ্য"><div class="wp-dlg-head"><b>এই নম্বরের সব তথ্য</b><button type="button" class="wp-dlg-x" aria-label="বন্ধ">✕</button></div><div class="wp-dlg-body"></div></dialog>' +
    '<audio class="wp-audio" autoplay></audio>';
  function $(s) { return root.querySelector(s); }
  var KEYS = [["1", ""], ["2", "ABC"], ["3", "DEF"], ["4", "GHI"], ["5", "JKL"], ["6", "MNO"], ["7", "PQRS"], ["8", "TUV"], ["9", "WXYZ"], ["*", ""], ["0", "+"], ["#", ""]];
  [".wp-dial .wp-keys", ".wp-dtmf"].forEach(function (sel) {
    var box = $(sel);
    KEYS.forEach(function (k) { var b = el("button", "wp-key", "<b>" + bn(k[0]) + "</b><small>" + k[1] + "</small>"); b.type = "button"; b.dataset.k = k[0]; box.appendChild(b); });
  });

  var panel = $(".wp-panel"), input = $(".wp-input"), msg = $(".wp-msg");
  function open() { panel.hidden = false; root.classList.add("open"); }
  function close() { if (!call) { panel.hidden = true; root.classList.remove("open"); } }
  function say(t, bad) { msg.hidden = !t; msg.textContent = t || ""; msg.classList.toggle("bad", !!bad); }
  $(".wp-fab").addEventListener("click", function () { if (panel.hidden) { open(); if (!call) input.focus(); } else close(); });
  $(".wp-x").addEventListener("click", close);
  $(".wp-bs").addEventListener("click", function () { input.value = input.value.slice(0, -1); input.focus(); });
  $(".wp-dial .wp-keys").addEventListener("click", function (e) { var b = e.target.closest(".wp-key"); if (b) { input.value += b.dataset.k; input.focus(); } });
  $(".wp-dtmf").addEventListener("click", function (e) {
    var b = e.target.closest(".wp-key"); if (!b || !call) return;
    try { if (call.session) call.session.sendDTMF(b.dataset.k); } catch (_) {}
  });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); dial(input.value); } });
  $(".wp-call").addEventListener("click", function () { dial(input.value); });

  /* ---------- কল চলার সময় ---------- */
  function showLive(c) {
    open();
    $(".wp-dial").hidden = true; $(".wp-live").hidden = false;
    $(".wp-dir").textContent = c.dir === "in" ? "আসা কল" : "কল যাচ্ছে";
    $(".wp-name").textContent = c.name || "নতুন নম্বর";
    $(".wp-number").textContent = c.number;
    $(".wp-in-actions").hidden = !(c.dir === "in" && !c.answered);
    $(".wp-actions").hidden = $(".wp-hang").hidden = c.dir === "in" && !c.answered;
    var o = $(".wp-order"); o.hidden = !c.orderId; if (c.orderId) o.href = "/admin/orders/" + c.orderId;
    $(".wp-fab").classList.add("busy");
  }
  function state(t) { $(".wp-state").textContent = t; }
  function hideLive() {
    $(".wp-dial").hidden = false; $(".wp-live").hidden = true; $(".wp-dtmf").hidden = true;
    $(".wp-mute").classList.remove("on"); $(".wp-fab").classList.remove("busy"); $(".wp-fab-dot").hidden = true;
  }
  function startTimer() {
    var t0 = Date.now();
    clearInterval(timer); timer = setInterval(function () { state(clock(Math.round((Date.now() - t0) / 1000))); }, 1000);
    clearInterval(pinger); pinger = setInterval(function () { if (call && call.id) post("/admin/phone/calls/" + call.id + "/ping"); }, 30000);
  }
  function answered() {
    if (!call || call.answered) return;
    call.answered = true; stopRing(); showLive(call); state(clock(0)); startTimer();
    if (call.id) post("/admin/phone/calls/" + call.id + "/answer");
  }
  function finished(reason, text) {
    if (!call) return;
    var c = call; call = null;
    clearInterval(timer); clearInterval(pinger); stopRing();
    var p = c.id ? post("/admin/phone/calls/" + c.id + "/end", { reason: reason }) : Promise.resolve({});
    p.then(function (r) {
      hideLive();
      var t = text || (r && r.result === "talked" ? "কথা হয়েছে " + bn(r.duration || 0) + " সেকেন্ড" + (r.charge ? " · খরচ ৳" + bn(r.charge) : "") : ({ no_answer: "ধরেননি", busy: "ব্যস্ত", missed: "মিস কল", rejected: "কেটে দিয়েছেন", failed: "কল যায়নি" })[r && r.result] || "কল শেষ");
      say(t, !(r && r.result === "talked"));
    });
    var a = $(".wp-audio"); a.srcObject = null;
  }
  $(".wp-hang").addEventListener("click", function () {
    if (!call) return;
    if (call.session) { try { call.session.terminate(); } catch (_) { finished(call.answered ? "" : "no_answer"); } }
    else finished(call.answered ? "" : "no_answer");
  });
  $(".wp-answer").addEventListener("click", function () {
    if (!call) return;
    if (call.session) {
      try { call.session.answer({ mediaConstraints: { audio: true, video: false } }); } catch (e) { say("মাইক্রোফোন চালু করা যায়নি", true); }
    } else answered();
  });
  $(".wp-reject").addEventListener("click", function () {
    if (!call) return;
    if (call.session) { call.rejected = true; try { call.session.terminate({ status_code: 486 }); } catch (_) {} }
    finished("rejected", "কেটে দিয়েছেন");
  });
  $(".wp-mute").addEventListener("click", function () {
    if (!call) return;
    var on = !this.classList.contains("on"); this.classList.toggle("on", on);
    this.querySelector("span").textContent = on ? "মিউট আছে" : "মিউট";
    if (call.session) { try { on ? call.session.mute({ audio: true }) : call.session.unmute({ audio: true }); } catch (_) {} }
  });
  $(".wp-kp").addEventListener("click", function () { var k = $(".wp-dtmf"); k.hidden = !k.hidden; });

  /* বিস্তারিত: নম্বরের সব অর্ডার, কল, SMS */
  var dlg = $(".wp-dlg");
  function details(number) {
    var body = $(".wp-dlg-body"); body.innerHTML = '<p class="muted">লোড হচ্ছে…</p>';
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
    fetch("/admin/phone/lookup?number=" + encodeURIComponent(number), { credentials: "same-origin" })
      .then(function (r) { return r.text(); }).then(function (h) { body.innerHTML = h; })
      .catch(function () { body.innerHTML = '<p class="muted">লোড হয়নি</p>'; });
  }
  $(".wp-info").addEventListener("click", function () { if (call) details(call.number); });
  $(".wp-dlg-x").addEventListener("click", function () { dlg.close ? dlg.close() : dlg.removeAttribute("open"); });

  /* ঘণ্টি (আসা কল) */
  function ring() {
    stopRing();
    try {
      var A = window.AudioContext || window.webkitAudioContext, ctx = new A(), on = true;
      var beep = function () {
        if (!on) return;
        [0, 0.45].forEach(function (d) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.frequency.value = 440; o.connect(g); g.connect(ctx.destination);
          g.gain.setValueAtTime(0.15, ctx.currentTime + d); g.gain.setValueAtTime(0, ctx.currentTime + d + 0.35);
          o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.4);
        });
      };
      beep(); var iv = setInterval(beep, 2500);
      ringer = function () { on = false; clearInterval(iv); try { ctx.close(); } catch (_) {} };
    } catch (_) {}
    $(".wp-fab-dot").hidden = false;
  }
  function stopRing() { if (ringer) { ringer(); ringer = null; } }

  /* কল চলার সময় পাতা বদলালে কল কেটে যায় — তাই লিংক নতুন ট্যাবে */
  document.addEventListener("click", function (e) {
    if (!call) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || root.contains(a) || a.target === "_blank" || a.href.indexOf("tel:") === 0) return;
    e.preventDefault(); window.open(a.href, "_blank", "noopener");
  }, true);
  window.addEventListener("beforeunload", function (e) { if (call) { e.preventDefault(); e.returnValue = ""; } });

  /* ---------- কল করা ---------- */
  function dial(raw, orderId) {
    var number = clean(raw);
    if (number.length < 5) { say("নম্বর লিখুন", true); open(); return; }
    if (call) { say("আগের কলটা শেষ করুন", true); return; }
    say("");
    call = { dir: "out", number: number, orderId: orderId || null, name: null, answered: false };
    showLive(call); state("সংযোগ হচ্ছে…");
    post("/admin/phone/calls", { direction: "out", number: number, order_id: orderId || "" }).then(function (r) {
      if (!call) return;
      if (!r || !r.ok) { var c = call; call = null; hideLive(); say((r && r.message) || "কল করা যায়নি", true); return c; }
      call.id = r.id; call.name = r.name; call.orderId = r.orderId; call.number = r.number; showLive(call);
      if (cfg.test) { state("রিং হচ্ছে… (টেস্ট)"); setTimeout(function () { if (call && !call.answered) answered(); }, 2500); return; }
      state("রিং হচ্ছে…");
      try {
        var s = ua.call("sip:" + r.number + "@" + cfg.domain, {
          mediaConstraints: { audio: true, video: false },
          pcConfig: { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] },
        });
        hook(s); call.session = s;
      } catch (e) { finished("failed", "কল যায়নি: " + (e && e.message || "")); }
    });
  }
  function hook(s) {
    s.on("peerconnection", function (e) {
      e.peerconnection.addEventListener("track", function (ev) { $(".wp-audio").srcObject = ev.streams[0]; });
    });
    s.on("progress", function () { if (call && call.dir === "out") state("রিং হচ্ছে…"); });
    s.on("confirmed", answered);
    s.on("ended", function () { finished(""); });
    s.on("failed", function (e) {
      if (!call) return;
      var c = (e && e.cause) || "", map = { Busy: "busy", "No Answer": "no_answer", Unavailable: "no_answer", Canceled: call.dir === "in" ? (call.rejected ? "rejected" : "missed") : "no_answer", Rejected: "rejected" };
      finished(map[c] || "failed", call.dir === "out" && !map[c] ? "কল যায়নি (" + c + ")" : null);
    });
  }

  /* ---------- কল আসা ---------- */
  function incoming(number, session) {
    if (call) { if (session) try { session.terminate({ status_code: 486 }); } catch (_) {} return; }
    call = { dir: "in", number: clean(number), session: session || null, answered: false };
    if (session) hook(session);
    showLive(call); state("কল আসছে…"); ring();
    post("/admin/phone/calls", { direction: "in", number: call.number }).then(function (r) {
      if (!call || !r || !r.ok) return;
      call.id = r.id; call.name = r.name; call.orderId = r.orderId; call.number = r.number || call.number; showLive(call);
      if (call.answered) post("/admin/phone/calls/" + call.id + "/answer");
    });
  }
  $(".wp-test-in").addEventListener("click", function () { var n = clean(input.value) || "01812345678"; incoming(n, null); });

  /* অর্ডারের তালিকা/পাতার "কল" বোতাম আর নম্বর → ব্রাউজার থেকেই কল */
  document.addEventListener("click", function (e) {
    if (!cfg || !cfg.on) return;
    var a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (!a || root.contains(a)) return;
    e.preventDefault();
    var holder = a.closest("[data-order-id]");
    var oid = a.getAttribute("data-order") || (holder ? holder.getAttribute("data-order-id") : "");
    input.value = a.getAttribute("href").slice(4);
    dial(input.value, oid);
  });

  /* ---------- চালু ---------- */
  function loadJsSip() {
    return new Promise(function (res, rej) {
      if (window.JsSIP) return res();
      var s = document.createElement("script"); s.src = "/js/jssip.min.js?v=3.14.2"; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  fetch("/admin/phone/config", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : { on: false }; }).then(function (c) {
    if (!c || !c.on) return;
    cfg = c;
    document.body.appendChild(root);
    document.body.classList.add("wp-on");
    $(".wp-line").textContent = (c.number ? "নম্বর " + c.number : "SellxBD-র নম্বর থেকে") + (c.test ? " · টেস্ট মোড" : "");
    if (c.test) { $(".wp-test-in").hidden = false; return; }
    loadJsSip().then(function () {
      var J = window.JsSIP;
      ua = new J.UA({
        sockets: [new J.WebSocketInterface(c.wss)], uri: "sip:" + c.user + "@" + c.domain, password: c.pass,
        register: !!c.incoming, session_timers: false, user_agent: "SellxBD-Panel",
      });
      ua.on("newRTCSession", function (e) { if (e.originator === "remote") incoming(e.request.from.uri.user, e.session); });
      ua.on("registrationFailed", function () { $(".wp-line").textContent = "কল আসা বন্ধ — সংযোগ হয়নি"; });
      ua.start();
    }).catch(function () { $(".wp-line").textContent = "ফোন চালু হয়নি"; });
  }).catch(function () {});
})();
