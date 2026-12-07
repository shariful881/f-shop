/* ইমেইল যাচাইয়ের পাতা: ৬ ঘরের কোড, ৬ অঙ্ক হলে নিজে জমা, আবার পাঠানোর ৬০ সেকেন্ড, লিংকে যাচাই হলে নিজে বোঝা; অভিনন্দনের পর ড্যাশবোর্ড */
(function () {
  var BN = "০১২৩৪৫৬৭৮৯";
  var toEn = function (s) { return s.replace(/[০-৯]/g, function (d) { return String(BN.indexOf(d)); }).replace(/\D/g, "").slice(0, 6); };
  var otp = document.querySelector("[data-ve-otp]");
  if (otp) {
    document.documentElement.classList.add("ve-js");
    var input = otp.querySelector("input"), boxes = otp.querySelectorAll(".ve-box"), form = otp.closest("form");
    var sent = false;
    var paint = function () {
      var v = input.value;
      boxes.forEach(function (b, i) {
        b.textContent = v[i] || "";
        b.classList.toggle("filled", !!v[i]);
        b.classList.toggle("cur", document.activeElement === input && i === Math.min(v.length, 5));
      });
    };
    input.addEventListener("input", function () {
      otp.classList.remove("bad");
      input.value = toEn(input.value);
      paint();
      if (input.value.length === 6 && !sent) { sent = true; form.querySelector("button").disabled = true; form.submit(); }
    });
    input.addEventListener("focus", paint);
    input.addEventListener("blur", paint);
    if (document.querySelector(".ve-alert-err")) otp.classList.add("bad");
    form.addEventListener("submit", function () { sent = true; });
    paint();
  }

  // আবার পাঠান — ৬০ সেকেন্ড পরে
  var rs = document.querySelector("[data-ve-resend]");
  if (rs) {
    var label = rs.querySelector("[data-ve-resend-label]"), key = "ve_rs", until = 0;
    try { until = parseInt(sessionStorage.getItem(key) || "0", 10); } catch (e) {}
    if (!until && !document.querySelector(".ve-alert")) until = Date.now() + 60000; // প্রথমবার পাতা খুললে (কোড এইমাত্র গেছে)
    var tick = function () {
      var left = Math.ceil((until - Date.now()) / 1000);
      if (left > 0) { rs.disabled = true; label.textContent = "আবার পাঠান (" + left + "s)"; setTimeout(tick, 1000); }
      else { rs.disabled = false; label.textContent = "আবার পাঠান"; }
    };
    rs.closest("form").addEventListener("submit", function () { try { sessionStorage.setItem(key, String(Date.now() + 60000)); } catch (e) {} });
    try { sessionStorage.setItem(key, String(until)); } catch (e) {}
    tick();
  }

  // অন্য ট্যাব/ফোনে লিংকে চাপলে এই পাতা নিজে বুঝে অভিনন্দনে যায়
  var poll = document.querySelector("[data-ve-poll]");
  if (poll) {
    var url = poll.getAttribute("data-ve-poll"), done = poll.getAttribute("data-ve-done"), n = 0;
    var check = function () {
      if (n++ > 360 || document.hidden) return setTimeout(check, 5000);
      fetch(url, { credentials: "same-origin", cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (j && j.verified) location.href = done; else setTimeout(check, 5000); })
        .catch(function () { setTimeout(check, 8000); });
    };
    setTimeout(check, 5000);
  }

  // অভিনন্দনের ৩ ধাপ শেষ হলে ড্যাশবোর্ড
  var go = document.querySelector("[data-ve-go]");
  if (go) setTimeout(function () { location.href = go.getAttribute("data-ve-go"); }, 4000);
})();
