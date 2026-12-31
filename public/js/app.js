/* SellxBD — সাধারণ JS (কোনো framework নয়) */
(function () {
  "use strict";
  var bnDigits = "০১২৩৪৫৬৭৮৯";
  function bn(s) { return String(s).replace(/[0-9]/g, function (d) { return bnDigits[d]; }); }
  function taka(n) { return "৳" + bn(String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")); }

  var toastTimer;
  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }
  window.fshopToast = toast;

  /* ---- কার্টে যোগ (AJAX) ---- */
  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (!form.matches || !form.matches("[data-add-to-cart]")) return;
    e.preventDefault();
    var btn = form.querySelector("button");
    if (btn) btn.disabled = true;
    fetch(form.action, {
      method: "POST",
      body: new FormData(form),
      headers: { Accept: "application/json" },
      credentials: "same-origin",
    })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.redirect) { location.href = d.redirect; return; }
        var side = document.querySelector("[data-side-cart]");
        if (side) {
          var name = form.closest(".card") && form.closest(".card").querySelector(".card-title");
          side.querySelector("[data-side-msg]").textContent = (d.ok ? "✓ " : "") + (d.message || "") + (name ? " — " + name.textContent : "");
          side.querySelector("[data-side-count]").textContent = bn(d.count || 0);
          side.hidden = false;
          requestAnimationFrame(function () { side.classList.add("open"); });
        } else toast(d.message || "");
        if (d.count != null) {
          document.querySelectorAll("[data-cart-count]").forEach(function (el) { el.textContent = bn(d.count); if (el.dataset.n) el.dataset.n = d.count; });
        }
        if (d.ok && d.event_id && window.fshopTrack) {
          window.fshopTrack("AddToCart", d.fb_params || {}, d.event_id);
        }
      })
      .catch(function () { toast("সমস্যা হয়েছে, আবার চেষ্টা করুন"); })
      .finally(function () { if (btn) btn.disabled = false; });
  });

  /* ---- অর্ডার ফর্ম: মোট টাকা হিসাব + দুবার সাবমিট আটকানো ---- */
  document.querySelectorAll("[data-order-form]").forEach(function (form) {
    var subtotal = +form.dataset.subtotal || 0;
    var charges = { inside: +form.dataset.inside || 0, outside: +form.dataset.outside || 0 };
    var freeMin = +form.dataset.freeMin || 0;
    var coupon = null; // সার্ভার থেকে পাওয়া কুপনের নিয়ম
    function couponDiscount(sub, delivery) {
      if (!coupon || sub < (coupon.min_order || 0)) return 0;
      if (coupon.type === "fixed") return Math.min(coupon.value, sub);
      if (coupon.type === "percent") {
        var d = Math.floor(sub * Math.min(100, coupon.value) / 100);
        return coupon.max_discount ? Math.min(d, coupon.max_discount) : d;
      }
      return delivery;
    }
    function update() {
      var vr = form.querySelector("input[name=variant_id]:checked") || form.querySelector("select[name=variant_id] option:checked");
      subtotal = vr && vr.dataset.price ? +vr.dataset.price : +form.dataset.subtotal || 0;
      var sub = form.querySelector("[data-subtotal-text]");
      if (sub) sub.textContent = taka(subtotal);
      var checked = form.querySelector("input[name=area]:checked");
      var d = freeMin > 0 && subtotal >= freeMin ? 0 : checked ? charges[checked.value] : 0;
      var dEl = form.querySelector("[data-delivery]");
      var tEl = form.querySelector("[data-total]");
      var disc = couponDiscount(subtotal, d);
      var row = form.querySelector("[data-discount-row]");
      if (row) { row.hidden = !disc; row.querySelector("[data-discount]").textContent = "-" + taka(disc); }
      if (dEl) dEl.textContent = !checked && !(freeMin > 0 && subtotal >= freeMin) && form.querySelector(".area-cards") ? "এলাকা বাছুন" : taka(d);
      if (tEl) tEl.textContent = taka(subtotal + d - disc);
      var tb = form.querySelector("[data-total-btn]");
      if (tb) tb.textContent = taka(subtotal + d - disc);
      // অগ্রিম পেমেন্ট: কত টাকা, আর ঢাকার বাইরে হলে দেখানো
      var adv = form.querySelector("[data-advance]");
      if (adv) {
        var tot = subtotal + d - disc, mode = adv.dataset.mode, amt = mode === "full" ? tot : mode === "fixed" ? Math.min(+adv.dataset.fixed || 0, tot) : Math.min(d, tot);
        var am = adv.querySelector("[data-adv-amount]");
        if (am) am.textContent = taka(Math.max(0, amt));
        if (adv.dataset.who === "outside" && !adv.dataset.force) adv.hidden = !(checked && checked.value === "outside") || amt <= 0;
        if (adv.dataset.who === "all") adv.hidden = amt <= 0;
      }
    }
    form.addEventListener("change", update);
    update();

    // কুপন প্রয়োগ
    var applyBtn = form.querySelector("[data-coupon-apply]");
    var codeInput = form.querySelector("[data-coupon]");
    var msg = form.querySelector("[data-coupon-msg]");
    function applyCoupon() {
      if (!codeInput.value.trim()) { coupon = null; update(); return; }
      var fd = new FormData(form);
      fetch("/coupon/check", { method: "POST", body: fd, credentials: "same-origin" })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          msg.textContent = d.message || "";
          msg.className = d.ok ? "ok-text" : "error";
          coupon = d.ok ? d : null;
          if (d.ok) codeInput.value = d.code;
          update();
        }).catch(function () {});
    }
    if (applyBtn && codeInput) {
      applyBtn.addEventListener("click", applyCoupon);
      codeInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); applyCoupon(); } });
      codeInput.addEventListener("input", function () { if (coupon) { coupon = null; msg.textContent = ""; update(); } });
      if (codeInput.value.trim()) applyCoupon();
    }

    // InitiateCheckout: ল্যান্ডিং ফর্মে প্রথমবার ফোকাস করলে (ব্রাউজার + সার্ভার, একই event_id)
    // চেকআউট পেজে এটা পেজ খোলার সময়ই যায়
    if (form.dataset.source === "landing") {
      var icSent = false;
      form.addEventListener("focusin", function () {
        if (icSent) return;
        icSent = true;
        var id = "ic_" + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
        if (window.fshopTrack) {
          window.fshopTrack("InitiateCheckout", {
            content_type: "product", content_ids: [form.dataset.trackId || form.dataset.productId],
            contents: [{ id: form.dataset.trackId || form.dataset.productId, quantity: 1, item_price: subtotal }],
            num_items: 1, value: subtotal, currency: "BDT",
          }, id);
        }
        var fd = new FormData();
        fd.append("event_id", id);
        fd.append("product_id", form.dataset.productId || "");
        fetch("/t/ic", { method: "POST", body: fd, credentials: "same-origin", keepalive: true }).catch(function () {});
      });
    }

    function phoneDigits() {
      var el = form.querySelector("input[name=phone]");
      var d = ((el && el.value) || "")
        .replace(/[০-৯]/g, function (x) { return String(bnDigits.indexOf(x)); })
        .replace(/\D/g, "")
        .replace(/^(00)?880?/, "0");
      if (d.length === 10 && d[0] === "1") d = "0" + d;
      return d;
    }

    // অসম্পূর্ণ অর্ডার: সঠিক নম্বর লেখার পর অর্ডার না করে চলে গেলে দোকানদার তালিকায় দেখবে
    var submitted = false, lastDraft = "", draftTimer = 0;
    function sendDraft(leaving) {
      if (form.dataset.draft !== "1" || submitted) return;
      var ph = phoneDigits();
      if (!/^01[3-9]\d{8}$/.test(ph)) return;
      var fd = new FormData();
      ["name", "address"].forEach(function (k) { var el = form.querySelector("[name=" + k + "]"); fd.append(k, el ? el.value.slice(0, 300) : ""); });
      fd.append("phone", ph);
      var ar = form.querySelector("input[name=area]:checked");
      fd.append("area", ar ? ar.value : "");
      var vr = form.querySelector("input[name=variant_id]:checked") || form.querySelector("select[name=variant_id] option:checked");
      fd.append("variant_id", vr ? vr.value : "");
      fd.append("product_id", form.dataset.productId || "");
      fd.append("source", form.dataset.source || "");
      var key = [ph, fd.get("name"), fd.get("address"), fd.get("area"), fd.get("variant_id")].join("|");
      if (key === lastDraft) return;
      lastDraft = key;
      if (leaving && navigator.sendBeacon) navigator.sendBeacon("/t/draft", fd);
      else fetch("/t/draft", { method: "POST", body: fd, credentials: "same-origin", keepalive: true }).catch(function () {});
    }
    if (form.dataset.draft === "1") {
      var later = function () { clearTimeout(draftTimer); draftTimer = setTimeout(sendDraft, 2000); };
      form.addEventListener("input", later);
      form.addEventListener("change", later);
      document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") sendDraft(true); });
      window.addEventListener("pagehide", function () { sendDraft(true); });
    }

    form.addEventListener("submit", function (e) {
      if (form.querySelector("input[name=variant_id]") && !form.querySelector("input[name=variant_id]:checked")) {
        e.preventDefault();
        toast("সাইজ/রং বাছাই করুন");
        if (window.SellxVt) window.SellxVt(form);
        return;
      }
      var phone = form.querySelector("input[name=phone]");
      var digits = phoneDigits();
      if (!/^01[3-9]\d{8}$/.test(digits)) {
        e.preventDefault();
        toast("সঠিক মোবাইল নম্বর লিখুন (01XXXXXXXXX)");
        phone.focus();
        return;
      }
      var advBox = form.querySelector("[data-advance]");
      var trxIn = form.querySelector("input[name=pay_trx]");
      if (advBox && !advBox.hidden && trxIn && !/^[A-Za-z0-9 -]{6,24}$/.test(trxIn.value.trim())) {
        e.preventDefault();
        toast("অগ্রিম পাঠিয়ে Transaction ID লিখুন");
        trxIn.focus();
        return;
      }
      var btn = form.querySelector("[data-submit]");
      if (btn) {
        if (btn.disabled) { e.preventDefault(); return; }
        btn.disabled = true;
        btn.textContent = "অপেক্ষা করুন…";
      }
      submitted = true;
      clearTimeout(draftTimer);
    });
  });

  /* ---- কাউন্টডাউন: নির্দিষ্ট সময় পর্যন্ত, অথবা প্রতিটা ভিজিটরের জন্য আলাদা ---- */
  document.querySelectorAll("[data-countdown]").forEach(function (box) {
    var end;
    if (box.dataset.countdown === "fixed" && box.dataset.ends) {
      end = new Date(box.dataset.ends + ":00+06:00").getTime(); // ঢাকার সময়
    } else {
      var key = box.dataset.key, mins = +box.dataset.minutes || 120;
      try { end = +localStorage.getItem(key); } catch (e) {}
      if (!end || end < Date.now()) {
        end = Date.now() + mins * 60000;
        try { localStorage.setItem(key, String(end)); } catch (e) {}
      }
    }
    function pad(n) { return bn(n < 10 ? "0" + n : String(n)); }
    function tick() {
      var left = Math.max(0, end - Date.now());
      var sec = Math.floor(left / 1000);
      var v = { d: Math.floor(sec / 86400), h: Math.floor(sec % 86400 / 3600), m: Math.floor(sec % 3600 / 60), s: sec % 60 };
      Object.keys(v).forEach(function (k) { var el = box.querySelector("[data-cd=" + k + "]"); if (el) el.textContent = pad(v[k]); });
      if (left <= 0) clearInterval(timer);
    }
    var timer = setInterval(tick, 1000);
    tick();
  });

  /* ---- YouTube: ক্লিক করলে তবেই ভিডিও লোড (পেজ দ্রুত খোলে) ---- */
  document.querySelectorAll("[data-yt]").forEach(function (box) {
    var btn = box.querySelector(".video-thumb");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var f = document.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + box.dataset.yt + "?autoplay=1&rel=0";
      f.allow = "autoplay; encrypted-media; picture-in-picture";
      f.allowFullscreen = true;
      f.title = "ভিডিও";
      box.innerHTML = "";
      box.appendChild(f);
    });
  });
})();

/* প্রো থিম: ব্যানার স্লাইডার (৫ সেকেন্ডে বদলায়, আঙুলে সরানো যায়) */
(function () {
  var slider = document.querySelector("[data-slider]");
  if (!slider) return;
  var track = slider.querySelector(".px-slides");
  var dots = slider.querySelectorAll("[data-dot]");
  var n = track.children.length;
  if (n < 2) return;
  function idx() { return Math.round(track.scrollLeft / track.clientWidth); }
  function go(i) { track.scrollTo({ left: ((i + n) % n) * track.clientWidth, behavior: "smooth" }); }
  track.addEventListener("scroll", function () {
    var i = idx();
    dots.forEach(function (d, k) { d.classList.toggle("on", k === i); });
  }, { passive: true });
  dots.forEach(function (d) { d.addEventListener("click", function () { go(+d.dataset.dot); }); });
  var t = setInterval(function () { go(idx() + 1); }, 5000);
  track.addEventListener("touchstart", function () { clearInterval(t); }, { passive: true });
})();

/* পণ্যের ছবি: আঙুলে সরানো যায়, নিজে একবার ঘুরে প্রথম ছবিতে থামে; ক্রেতা নিজে ছবি বদলালে বা চাপলে আর নিজে চলে না */
(function () {
  var track = document.querySelector("[data-pp-slides]");
  if (!track) return;
  var n = track.children.length, count = document.querySelector("[data-pp-count]");
  var thumbs = document.querySelectorAll("[data-pp-thumb]");
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var D = "০১২৩৪৫৬৭৮৯";
  function bn(s) { return String(s).replace(/[0-9]/g, function (d) { return D[d]; }); }
  function idx() { return Math.min(n - 1, Math.max(0, Math.round(track.scrollLeft / (track.clientWidth || 1)))); }
  function go(i) { track.scrollTo({ left: i * track.clientWidth, behavior: calm ? "auto" : "smooth" }); }
  var shown = 0;
  track.addEventListener("scroll", function () {
    var i = idx();
    if (i === shown) return;
    shown = i;
    if (count) count.textContent = bn(i + 1) + "/" + bn(n);
    thumbs.forEach(function (t, k) { t.classList.toggle("on", k === i); });
    var t = thumbs[i];
    if (t) t.parentNode.scrollLeft = t.offsetLeft - t.parentNode.offsetLeft - t.parentNode.clientWidth / 2 + t.offsetWidth / 2;
  }, { passive: true });

  var done = calm, inView = false, held = false, loaded = false, timer = null;
  function arm() {
    clearTimeout(timer); timer = null;
    if (done || !inView || held || !loaded || document.hidden) return;
    timer = setTimeout(function () {
      var next = (idx() + 1) % n, img = track.children[next];
      if (!img.complete) { arm(); return; }
      go(next);
      if (next === 0) done = true; else arm();
    }, idx() === 0 ? 6000 : 4000);
  }
  function stop() { done = true; clearTimeout(timer); }
  function hold(v) { return function () { held = v; arm(); }; }
  thumbs.forEach(function (t, k) { t.addEventListener("click", function () { stop(); go(k); }); });
  track.addEventListener("click", stop);
  track.addEventListener("keydown", stop);
  track.addEventListener("wheel", function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) stop(); }, { passive: true });
  var x0 = 0, y0 = 0;
  track.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; hold(true)(); }, { passive: true });
  track.addEventListener("touchmove", function (e) {
    var dx = Math.abs(e.touches[0].clientX - x0), dy = Math.abs(e.touches[0].clientY - y0);
    if (dx > 8 && dx > dy) stop(); // শুধু পেজ নিচে নামালে থামে না
  }, { passive: true });
  track.addEventListener("touchend", hold(false), { passive: true });
  track.addEventListener("touchcancel", hold(false), { passive: true });
  track.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") hold(true)(); });
  track.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") hold(false)(); });
  document.addEventListener("visibilitychange", arm);
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { inView = es[es.length - 1].intersectionRatio >= 0.5; arm(); }, { threshold: [0, 0.5] }).observe(track);
  function ready() {
    loaded = true;
    for (var i = 1; i < n; i++) track.children[i].loading = "eager";
    arm();
  }
  if (document.readyState === "complete") ready(); else window.addEventListener("load", ready);
})();

/* অফারের পপআপ (দিনে একবার), উপরে যান বাটন, সাজানো বদলালে সাথে সাথে */
(function () {
  var pop = document.querySelector("[data-popup]");
  if (pop) {
    var key = "popup:" + pop.dataset.key, today = new Date().toDateString(), seen = null;
    try { seen = localStorage.getItem(key); } catch (e) {}
    if (seen !== today) {
      setTimeout(function () { pop.hidden = false; }, (+pop.dataset.delay || 0) * 1000);
      var close = function () { pop.hidden = true; try { localStorage.setItem(key, today); } catch (e) {} };
      pop.addEventListener("click", function (e) { if (e.target === pop || e.target.closest("[data-popup-close]")) close(); });
    }
  }
  var top = document.querySelector("[data-back-top]");
  if (top) {
    window.addEventListener("scroll", function () { top.hidden = window.scrollY < 600; }, { passive: true });
    top.addEventListener("click", function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); });
  }
  document.querySelectorAll("[data-autosubmit]").forEach(function (sel) {
    sel.addEventListener("change", function () { sel.form.submit(); });
  });
})();


/* পণ্যের পেজ: ছবিতে চাপলে বড় করে দেখা, শেয়ার বাটন */
(function () {
  if (document.querySelector("[data-zoom-on]")) {
    document.addEventListener("click", function (e) {
      var img = e.target.closest && e.target.closest(".landing-img img, .gallery-track img, .lp-gallery img, .pp-main-img img");
      if (!img) return;
      var box = document.createElement("div");
      box.className = "pd-zoom";
      box.innerHTML = '<button type="button" aria-label="বন্ধ করুন">✕</button>';
      var big = document.createElement("img");
      big.src = img.currentSrc || img.src; big.alt = img.alt || "";
      box.appendChild(big);
      box.addEventListener("click", function (ev) { if (ev.target !== big) box.remove(); });
      big.addEventListener("click", function () { box.classList.toggle("in"); });
      document.body.appendChild(box);
    });
  }
  var share = document.querySelector("[data-share-url]");
  if (share) {
    var url = location.origin + share.dataset.shareUrl;
    share.addEventListener("click", function (e) {
      var b = e.target.closest("[data-share]");
      if (!b) return;
      e.preventDefault();
      var k = b.dataset.share;
      if (k === "facebook") window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url), "_blank", "noopener");
      if (k === "whatsapp") window.open("https://wa.me/?text=" + encodeURIComponent(document.title + " " + url), "_blank", "noopener");
      if (k === "copy") {
        var done = function () { b.textContent = "কপি হয়েছে ✓"; };
        if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () {}); else done();
      }
    });
  }
})();


/* পাশের কার্ট বন্ধ করা */
document.addEventListener("click", function (e) {
  var side = document.querySelector("[data-side-cart]");
  if (!side || side.hidden) return;
  if (e.target === side || (e.target.closest && e.target.closest("[data-side-close]"))) {
    side.classList.remove("open");
    setTimeout(function () { side.hidden = true; }, 220);
  }
});

/* অর্ডার ফর্ম স্ক্রিনে থাকলে নিচের "অর্ডার করুন" বার লুকানো (ফর্মের বাটন ঢেকে না যায়) */
(function () {
  var bar = document.querySelector(".sticky-order");
  var order = document.getElementById("order");
  if (!bar || !order || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (es) {
    bar.classList.toggle("is-hidden", es[0].isIntersecting);
  }, { rootMargin: "0px 0px -20% 0px" }).observe(order);
})();

/* পণ্যের বিস্তারিত পেজ: গ্যালারি, সাইজ অনুযায়ী দাম, কার্টে যোগ (পেজ না বদলে), নিচের বাটন */
(function () {
  var D = "০১২৩৪৫৬৭৮৯";
  function bn(s) { return String(s).replace(/[0-9]/g, function (d) { return D[d]; }); }
  function taka(n) { return "৳" + bn(String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")); }
  function toast(msg) { var t = document.getElementById("toast"); if (!t) return; t.textContent = msg; t.classList.add("show"); setTimeout(function () { t.classList.remove("show"); }, 2500); }
  var form = document.querySelector("[data-pp-form]");
  var big = document.querySelector("[data-pp-big]");
  document.querySelectorAll("[data-pp-thumb]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (big) big.src = b.dataset.ppThumb;
      document.querySelectorAll("[data-pp-thumb]").forEach(function (x) { x.classList.toggle("on", x === b); });
    });
  });
  if (!form) return;
  var priceEl = document.querySelector("[data-pp-price]");
  form.addEventListener("change", function () {
    var v = form.querySelector("input[name=variant_id]:checked") || form.querySelector("select[name=variant_id] option:checked");
    if (v && v.dataset.price && priceEl) priceEl.textContent = taka(+v.dataset.price);
  });
  form.addEventListener("submit", function (e) {
    if (!e.submitter || !e.submitter.hasAttribute("data-pp-cart")) return; // এখনই কিনুন → সাধারণভাবে চেকআউটে
    e.preventDefault();
    var btn = e.submitter; btn.disabled = true;
    fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" }, credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (d.redirect) { location.href = d.redirect; return; }
        document.querySelectorAll("[data-cart-count]").forEach(function (el) { el.textContent = bn(d.count || 0); if (el.dataset.n) el.dataset.n = d.count || 0; });
        var side = document.querySelector("[data-side-cart]");
        if (side) {
          side.querySelector("[data-side-msg]").textContent = (d.ok ? "✓ " : "") + (d.message || "");
          side.querySelector("[data-side-count]").textContent = bn(d.count || 0);
          side.hidden = false; requestAnimationFrame(function () { side.classList.add("open"); });
        } else toast(d.message || "");
        if (d.ok && d.event_id && window.fshopTrack) window.fshopTrack("AddToCart", d.fb_params || {}, d.event_id);
      })
      .catch(function () { toast("সমস্যা হয়েছে, আবার চেষ্টা করুন"); })
      .finally(function () { btn.disabled = false; });
  });
  var go = function (sel) {
    var b = form.querySelector(sel);
    if (!form.checkValidity()) { document.getElementById("buy").scrollIntoView({ behavior: "smooth", block: "center" }); form.reportValidity(); return; }
    if (form.requestSubmit) form.requestSubmit(b); else b.click();
  };
  var sc = document.querySelector("[data-pp-sticky-cart]"), sb = document.querySelector("[data-pp-sticky-buy]");
  if (sc) sc.addEventListener("click", function () { go("[data-pp-cart]"); });
  if (sb) sb.addEventListener("click", function () { go("button[name=buy_now]"); });
  var sticky = document.querySelector("[data-pp-sticky]"), actions = form.querySelector(".pp-actions");
  if (sticky && actions && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { sticky.classList.toggle("is-hidden", es[0].isIntersecting); }).observe(actions);
  }
})();


/* কার্ট/চেকআউট: পরিমাণ +/− আর মুছে ফেলা — পেজ না বদলে, ফর্মে লেখা তথ্য হারায় না */
(function () {
  var box = document.querySelector("[data-cart-items]");
  if (!box) return;
  var D = "০১২৩৪৫৬৭৮৯";
  function bn(s) { return String(s).replace(/[0-9]/g, function (d) { return D[d]; }); }
  function taka(n) { return "৳" + bn(String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")); }
  function totals(d) {
    document.querySelectorAll("[data-cart-count]").forEach(function (el) { el.textContent = bn(d.count || 0); if (el.dataset.n) el.dataset.n = d.count || 0; });
    var sub = document.querySelector("[data-cart-subtotal]");
    if (sub) sub.textContent = taka(d.subtotal);
    var of = document.querySelector("[data-order-form]");
    if (of) { of.dataset.subtotal = String(d.subtotal); of.dispatchEvent(new Event("change", { bubbles: true })); }
  }
  box.addEventListener("submit", function (e) {
    var f = e.target, row = f.closest("[data-ci-row]");
    if (!row) return;
    e.preventDefault();
    var btns = row.querySelectorAll("button"); btns.forEach(function (b) { b.disabled = true; });
    fetch(f.action, { method: "POST", body: new FormData(f), headers: { Accept: "application/json" }, credentials: "same-origin" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (f.action.indexOf("/cart/remove") >= 0) {
          if (d.empty) { location.reload(); return; }
          row.remove(); totals(d); return;
        }
        if (!d.ok) { location.reload(); return; }
        var q = d.qty;
        row.querySelector("[data-ci-qty]").textContent = bn(q);
        var tot = row.querySelector("[data-ci-total]"); tot.textContent = taka(d.line_total);
        var cmp = row.querySelector("[data-ci-compare]"); if (cmp) cmp.textContent = taka(+cmp.dataset.ciCompare * q);
        var unit = row.querySelector("[data-ci-unit]");
        if (q > 1) { if (!unit) { unit = document.createElement("small"); unit.className = "muted"; unit.setAttribute("data-ci-unit", ""); tot.parentNode.insertBefore(unit, tot.parentNode.querySelector("form")); } unit.textContent = "প্রতিটা " + taka(+tot.dataset.unit); }
        else if (unit) unit.remove();
        var forms = row.querySelectorAll(".ci-qty form");
        forms[0].querySelector("[name=qty]").value = String(q - 1);
        forms[1].querySelector("[name=qty]").value = String(q + 1);
        totals(d);
        btns.forEach(function (b) { b.disabled = false; });
        forms[0].querySelector("button").disabled = q <= 1;
        forms[1].querySelector("button").disabled = q >= d.max;
      })
      .catch(function () { f.submit(); });
  });
})();

/* অফারের কাউন্টডাউন — আজ রাত ১২টা পর্যন্ত */
(function () {
  var els = document.querySelectorAll("[data-countdown-midnight] [data-cd]");
  if (!els.length) return;
  var bnd = function (s) { return String(s).replace(/\d/g, function (d) { return "০১২৩৪৫৬৭৮৯"[d]; }); };
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  function tick() {
    var now = new Date(), end = new Date(now); end.setHours(24, 0, 0, 0);
    var s = Math.max(0, Math.floor((end - now) / 1000));
    var t = bnd(pad(Math.floor(s / 3600)) + ":" + pad(Math.floor(s % 3600 / 60)) + ":" + pad(s % 60));
    els.forEach(function (el) { el.textContent = t; });
  }
  tick(); setInterval(tick, 1000);
})();

/* ফুটারের "Powered by SellxBD" — পেজের নিচে এলে বার্তা নিজে ভেসে ওঠে (views/pro.tsx MadeBy) */
(function () {
  var badges = document.querySelectorAll(".mb-badge");
  if (!badges.length || !("IntersectionObserver" in window)) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { e.target.classList.toggle("is-shown", e.isIntersecting); });
  }, { threshold: 0.9 });
  badges.forEach(function (b) { io.observe(b); });
})();

/* ---- সাইজ/রং টাইল: বাছাই দেখানো, না বাছাই করে জমা দিলে সেখানে নিয়ে লাল করা ---- */
(function () {
  var boxes = document.querySelectorAll("[data-vt]");
  if (!boxes.length) return;
  function flag(box) {
    box.classList.remove("vt-err");
    void box.offsetWidth; // দোলা আবার চালাতে
    box.classList.add("vt-err");
    var h = box.querySelector("[data-vt-hint]");
    if (h) h.textContent = "আগে এখান থেকে একটা বাছাই করুন";
    box.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  window.SellxVt = function (form) { var b = form.querySelector("[data-vt]"); if (b) flag(b); };
  boxes.forEach(function (box) {
    var out = box.querySelector("[data-vt-picked]");
    box.addEventListener("change", function (e) {
      var r = e.target;
      if (!r || r.name !== "variant_id") return;
      box.classList.add("vt-done");
      box.classList.remove("vt-err");
      if (out) out.textContent = "✓ বাছাই: " + (r.getAttribute("data-label") || "");
    });
    // পণ্যের পেজে required রেডিও — ব্রাউজারের ছোট বার্তার বদলে আমাদের
    box.querySelectorAll("input[name=variant_id]").forEach(function (r) {
      r.addEventListener("invalid", function (e) { e.preventDefault(); if (!box.classList.contains("vt-err") || !box.dataset.vtT || Date.now() - box.dataset.vtT > 600) { box.dataset.vtT = Date.now(); flag(box); } });
    });
  });
})();

/* কাস্টম থিম: হোমের কার্ডে কালার বোতামে চাপলে ছবি, দাম আর বোতামের লিংক বদলায় (JS না চললে ওই পণ্যের পেজ খোলে) */
document.querySelectorAll("[data-dd-card]").forEach(function (card) {
  card.addEventListener("click", function (e) {
    var a = e.target.closest("[data-dd-pick]");
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    var img = card.querySelector("[data-dd-link] img");
    img.src = a.dataset.ddPick; img.alt = a.title;
    card.querySelector("[data-dd-price]").textContent = a.dataset.price;
    card.querySelector("[data-dd-old]").textContent = a.dataset.old;
    card.querySelector("[data-dd-name]").textContent = a.title;
    card.querySelectorAll("[data-dd-link]").forEach(function (l) { l.href = a.href + l.dataset.ddLink; });
    card.querySelectorAll("[data-dd-pick]").forEach(function (x) { x.classList.toggle("on", x === a); });
  });
});

/* কাস্টম থিম: ফেরার তীর — এই সাইটেরই আগের পাতায়, না থাকলে লিংকে */
document.addEventListener("click", function (e) {
  var a = e.target.closest && e.target.closest("[data-dd-back]");
  if (!a || history.length < 2 || document.referrer.indexOf(location.origin + "/") !== 0) return;
  e.preventDefault();
  history.back();
});

/* কাস্টম থিম: মোবাইলে #order লিংকে অর্ডার ফর্ম নিচ থেকে ওঠে; ফোনের Back বোতামে, বাইরে চাপলে বা × দিলে বন্ধ */
(function () {
  var box = document.querySelector("[data-sheet]");
  if (!box || !window.matchMedia) return;
  var mq = matchMedia("(max-width: 767px)"), root = document.documentElement, hash = "#" + box.id;
  var panel = box.querySelector(".dd-sheet"), from = null, pushed = false;
  root.classList.add("has-sheet");
  function sync() {
    var on = mq.matches && location.hash === hash, was = root.classList.contains("sheet-open");
    root.classList.toggle("sheet-open", on);
    if (on) { box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); } else { box.removeAttribute("role"); box.removeAttribute("aria-modal"); }
    if (on && !was) { panel.scrollTop = 0; box.querySelector(".dd-x").focus({ preventScroll: true }); }
    if (!on && was) { pushed = false; if (from && from.isConnected) from.focus({ preventScroll: true }); }
  }
  function close() {
    if (pushed) { history.back(); return; }
    history.replaceState(history.state, "", location.pathname + location.search);
    sync();
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href="' + hash + '"]');
    if (a && mq.matches && location.hash !== hash) { from = a; pushed = true; }
    if (e.target.closest && e.target.closest("[data-sheet-close]")) close();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && root.classList.contains("sheet-open")) close(); });
  window.addEventListener("hashchange", sync);
  window.addEventListener("popstate", sync);
  if (mq.addEventListener) mq.addEventListener("change", sync);
  if (box.dataset.sheet === "open" && mq.matches) history.replaceState(history.state, "", location.pathname + location.search + hash);
  sync();
  if (box.dataset.sheet === "open" && root.classList.contains("sheet-open")) { var bad = panel.querySelector(".error, .alert-error"); if (bad) bad.scrollIntoView({ block: "center" }); }
})();

/* কাস্টম থিম: পাশে সরানোর সারি — নিজে একটার পর একটা আসে, দুই পাশে তীর; ক্রেতা হাত দিলে ৮ সেকেন্ড থামে */
document.querySelectorAll("[data-dd-strip]").forEach(function (box) {
  var row = box.firstElementChild, prev = box.querySelector(".prev"), next = box.querySelector(".next");
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var timer = null, seen = false, held = false;
  function max() { return row.scrollWidth - row.clientWidth; }
  function step() { var a = row.children[0], b = row.children[1]; return b ? b.offsetLeft - a.offsetLeft : row.clientWidth; }
  function go(x) { row.scrollTo({ left: x, behavior: calm ? "auto" : "smooth" }); }
  function sync() { prev.hidden = row.scrollLeft < 20; next.hidden = row.scrollLeft > max() - 20; }
  function arm(ms) {
    clearTimeout(timer);
    if (calm || !seen || held || document.hidden || max() < 20) return;
    timer = setTimeout(function () {
      if (row.scrollLeft > max() - 20) go(0); else go((Math.round(row.scrollLeft / step()) + 1) * step());
      arm(3500);
    }, ms);
  }
  function used() { box.classList.add("used"); arm(8000); }
  prev.addEventListener("click", function () { go((Math.round(row.scrollLeft / step()) - 1) * step()); used(); });
  next.addEventListener("click", function () { go((Math.round(row.scrollLeft / step()) + 1) * step()); used(); });
  row.addEventListener("scroll", sync, { passive: true });
  var x0 = 0;
  row.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; held = true; clearTimeout(timer); }, { passive: true });
  ["touchend", "touchcancel"].forEach(function (n) {
    row.addEventListener(n, function (e) { held = false; if (Math.abs(e.changedTouches[0].clientX - x0) > 12) used(); else arm(3500); }, { passive: true });
  });
  box.addEventListener("focusin", function () { arm(8000); });
  window.addEventListener("resize", sync);
  document.addEventListener("visibilitychange", function () { arm(3500); });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { seen = es[es.length - 1].intersectionRatio >= 0.4; arm(3000); }, { threshold: [0, 0.4] }).observe(box);
  sync();
});
