/* সুপার অ্যাডমিন — চলন্ত আর লাইভ প্যানেল
 * - KPI-র সংখ্যা ০ থেকে গুনে ওঠে
 * - চাপলে বাটন/মেনুতে ঢেউ; চাইলে প্রতি ক্লিকে "টিক" শব্দ (শুরুতে বন্ধ)
 * - প্রতি ২০ সেকেন্ডে /super/live — নতুন দোকান, কনফার্ম অর্ডার, রিচার্জ এলে টোস্ট + "টুং" (শুরুতে চালু), সংখ্যা নিজে বদলায়
 */
(function () {
  "use strict";
  var me = document.currentScript;
  var canTopups = me && me.getAttribute("data-topups") === "1";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- বাংলা অঙ্ক ---------- */
  var BN = "০১২৩৪৫৬৭৮৯";
  function toBn(s) { return String(s).replace(/[0-9]/g, function (d) { return BN[d]; }); }
  function fromBn(s) { return String(s).replace(/[০-৯]/g, function (d) { return BN.indexOf(d); }); }
  function fmt(n, dec) {
    var v = dec ? n.toFixed(dec) : String(Math.round(n));
    var neg = v.charAt(0) === "-"; if (neg) v = v.slice(1);
    var parts = v.split("."), x = parts[0], last3 = x.slice(-3), rest = x.slice(0, -3);
    if (rest) last3 = "," + last3;
    x = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + last3; // en-IN ধাঁচে কমা
    return toBn((neg ? "-" : "") + x + (parts[1] ? "." + parts[1] : ""));
  }
  /** "৳১২,৩৪৫" → {pre:"৳", num:12345, dec:0, post:""} */
  function parse(text) {
    var m = fromBn(text).match(/^(\D*?)(-?[\d,]+(?:\.\d+)?)(.*)$/);
    if (!m) return null;
    var raw = m[2].replace(/,/g, "");
    return { pre: m[1], num: parseFloat(raw), dec: (raw.split(".")[1] || "").length, post: m[3] };
  }

  /* ---------- সংখ্যা গুনে ওঠা ---------- */
  function countTo(el, from, to, ms) {
    var p = parse(el.textContent);
    if (!p || isNaN(to)) return;
    if (reduce) { el.textContent = p.pre + fmt(to, p.dec) + p.post; return; }
    var t0 = 0;
    function step(t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      el.textContent = p.pre + fmt(from + (to - from) * e, p.dec) + p.post;
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function countUpAll() {
    var els = document.querySelectorAll(".sa-kpi-value");
    Array.prototype.forEach.call(els, function (el, i) {
      var p = parse(el.textContent);
      if (!p || !p.num) return;
      var final = el.textContent;
      el.textContent = p.pre + fmt(0, p.dec) + p.post;
      setTimeout(function () {
        countTo(el, 0, p.num, 900);
        setTimeout(function () { el.textContent = final; }, 950); // শেষে আসল লেখাই থাকে
      }, 120 + i * 60);
    });
  }

  /* ---------- শব্দ (ফাইল ছাড়া, ব্রাউজারেই বানানো) ---------- */
  var KEY_CLICK = "sa_snd_click", KEY_EVENT = "sa_snd_event";
  function getPref(k, def) { try { var v = localStorage.getItem(k); return v === null ? def : v === "1"; } catch (e) { return def; } }
  function setPref(k, on) { try { localStorage.setItem(k, on ? "1" : "0"); } catch (e) {} }
  var actx = null;
  function ctx() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === "suspended") actx.resume();
      return actx;
    } catch (e) { return null; }
  }
  function tone(freq, start, dur, vol, type) {
    var a = ctx(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + start;
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function clickSound() { tone(1800, 0, 0.045, 0.08, "triangle"); tone(900, 0.004, 0.05, 0.05, "sine"); }
  function ding() { if (getPref(KEY_EVENT, true)) { tone(880, 0, 0.35, 0.16); tone(1318.5, 0.11, 0.5, 0.13); } }

  // প্রথম ছোঁয়াতেই শব্দ চালু করে রাখা (ব্রাউজার ছোঁয়ার আগে শব্দ আটকায়)
  document.addEventListener("pointerdown", function () { if (getPref(KEY_EVENT, true) || getPref(KEY_CLICK, false)) ctx(); }, { once: true, capture: true });

  var CLICKABLE = "a[href], button, summary, label, select, [role=button], input[type=checkbox], input[type=radio], input[type=submit]";
  document.addEventListener("click", function (e) {
    if (!getPref(KEY_CLICK, false)) return;
    var t = e.target.closest && e.target.closest(CLICKABLE);
    if (!t || (t.tagName === "INPUT" && t.closest("label"))) return; // label-এ একবারই
    clickSound();
  }, true);

  /* ---------- চাপলে ঢেউ ---------- */
  if (!reduce) {
    document.addEventListener("pointerdown", function (e) {
      var t = e.target.closest && e.target.closest(".sa-nav a, .sa-kpi, .sa .btn, .sa-snd > button");
      if (!t) return;
      var r = t.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
      var cs = getComputedStyle(t);
      if (cs.position === "static") t.style.position = "relative";
      if (cs.overflow === "visible") t.style.overflow = "hidden";
      var s = document.createElement("span");
      s.className = "sa-ripple";
      s.style.cssText = "width:" + size + "px;height:" + size + "px;left:" + (e.clientX - r.left - size / 2) + "px;top:" + (e.clientY - r.top - size / 2) + "px";
      t.appendChild(s);
      setTimeout(function () { s.remove(); }, 550);
    }, true);
  }

  /* ---------- শব্দের সেটিং (উপরের বারে) ---------- */
  var sndBtn = document.querySelector("[data-snd-btn]");
  function paintSnd() {
    if (!sndBtn) return;
    var any = getPref(KEY_EVENT, true) || getPref(KEY_CLICK, false);
    sndBtn.querySelector(".sa-snd-on").hidden = !any;
    sndBtn.querySelector(".sa-snd-off").hidden = any;
  }
  if (sndBtn) {
    paintSnd();
    var pop = null;
    function closePop() { if (pop) { pop.remove(); pop = null; sndBtn.setAttribute("aria-expanded", "false"); } }
    function row(key, def, title, sub) {
      var l = document.createElement("label");
      l.innerHTML = "<span><b></b><small></small></span>";
      l.querySelector("b").textContent = title; l.querySelector("small").textContent = sub;
      var c = document.createElement("input"); c.type = "checkbox"; c.checked = getPref(key, def);
      c.addEventListener("change", function () {
        setPref(key, c.checked); paintSnd();
        if (c.checked) { if (key === KEY_CLICK) clickSound(); else { ctx(); tone(880, 0, 0.35, 0.16); tone(1318.5, 0.11, 0.5, 0.13); } }
      });
      l.appendChild(c);
      return l;
    }
    sndBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (pop) return closePop();
      pop = document.createElement("div");
      pop.className = "sa-snd-pop";
      pop.appendChild(row(KEY_EVENT, true, "নতুন খবরে শব্দ", "নতুন দোকান, অর্ডার, রিচার্জ এলে “টুং”"));
      pop.appendChild(row(KEY_CLICK, false, "প্রতি ক্লিকে শব্দ", "বাটন/মেনু চাপলে “টিক” — ভিডিও রেকর্ডের জন্য ভালো"));
      sndBtn.parentNode.appendChild(pop);
      sndBtn.setAttribute("aria-expanded", "true");
    });
    document.addEventListener("click", function (e) { if (pop && !pop.contains(e.target)) closePop(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePop(); });
  }

  /* ---------- টোস্ট ---------- */
  var box;
  function toast(kind, icon, title, text, href) {
    if (!box) { box = document.createElement("div"); box.className = "sa-toasts"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
    var t = document.createElement(href ? "a" : "div");
    t.className = "sa-toast t-" + kind;
    if (href) t.href = href;
    t.innerHTML = '<span class="sa-toast-ic"></span><div><b></b><span class="sa-toast-tx"></span></div>';
    t.querySelector(".sa-toast-ic").textContent = icon;
    t.querySelector("b").textContent = title;
    t.querySelector(".sa-toast-tx").textContent = text || "";
    box.appendChild(t);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(function () { t.classList.add("is-out"); setTimeout(function () { t.remove(); }, 380); }, 7000);
  }

  /* ---------- লাইভ সংখ্যা ---------- */
  function bump(el) {
    var host = el.closest(".sa-kpi") || el;
    host.classList.remove("is-bump"); void host.offsetWidth; host.classList.add("is-bump");
  }
  function setLive(key, val) {
    if (val == null) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-live="' + key + '"]'), function (el) {
      var p = parse(el.textContent);
      if (!p || p.num === val) return;
      countTo(el, p.num, val, 700);
      bump(el);
    });
  }
  function setBadge(key, n) {
    var b = document.querySelector('[data-live-badge="' + key + '"]');
    if (!b) return;
    var old = b.textContent;
    b.hidden = !n;
    b.textContent = n ? toBn(n) : "";
    if (n && old !== b.textContent) { b.classList.remove("is-bump"); void b.offsetWidth; b.classList.add("is-bump"); }
  }

  var state = document.querySelector("[data-live-state]");
  function liveOk(ok) {
    if (!state) return;
    state.classList.toggle("is-off", !ok);
    state.querySelector("b").textContent = ok ? "লাইভ" : "সংযোগ নেই";
  }

  var prev = null, busy = false;
  function poll() {
    if (busy || document.hidden) return;
    busy = true;
    fetch("/super/live", { credentials: "same-origin", headers: { accept: "application/json" }, cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        liveOk(true);
        if (prev) {
          var ns = d.shops - prev.shops;
          if (ns > 0 && d.lastShop) {
            toast("shop", "🆕", ns > 1 ? toBn(ns) + "টা নতুন দোকান খোলা হয়েছে" : "নতুন দোকান খোলা হয়েছে", d.lastShop.name, "/super/shops/" + encodeURIComponent(d.lastShop.id));
          }
          if (d.lastOrder && (!prev.lastOrder || d.lastOrder.id > prev.lastOrder.id)) {
            var no = d.ordersToday - prev.ordersToday;
            toast("order", "🛒", no > 1 ? toBn(no) + "টা নতুন কনফার্ম অর্ডার" : "নতুন কনফার্ম অর্ডার", "দোকান: " + d.lastOrder.name);
          }
          if (d.lastTopup && (!prev.lastTopup || d.lastTopup.id > prev.lastTopup.id)) {
            toast("topup", "💳", "রিচার্জ অনুমোদনের অপেক্ষায়", d.lastTopup.name + " — ৳" + fmt(d.lastTopup.amount, 0), "/super/topups");
          }
          if (ns > 0 || (d.lastOrder && (!prev.lastOrder || d.lastOrder.id > prev.lastOrder.id)) || (d.lastTopup && (!prev.lastTopup || d.lastTopup.id > prev.lastTopup.id))) ding();
        }
        if (prev) { // প্রথমবার শুধু মনে রাখা — পেজের সংখ্যা তো এইমাত্র সার্ভার থেকে এসেছে
          setLive("shops", d.shops);
          setLive("signups30", d.signups30);
          setLive("orders30", d.orders30);
          setLive("ordersToday", d.ordersToday);
          if (canTopups && d.topups != null) setBadge("topups", d.topups);
        }
        prev = d;
      })
      .catch(function () { liveOk(false); })
      .then(function () { busy = false; });
  }

  function start() {
    countUpAll();
    poll();
    setInterval(poll, 20000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) poll(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
