/* অর্ডার শিট: পিস লিখলে মোট, দামের ধাপ আর "আর কত পিস" দেখায়। হিসাব শুধু দেখানোর জন্য — আসল দাম সার্ভার বসায়। */
(function () {
  "use strict";
  var form = document.querySelector("[data-sheet]");
  if (!form) return;
  var bnD = "০১২৩৪৫৬৭৮৯";
  function bn(s) { return String(s).replace(/[0-9]/g, function (d) { return bnD[d]; }); }
  function taka(n) { return "৳" + bn(String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")); }
  function num(v) { return Math.min(999, parseInt(String(v).replace(/[০-৯]/g, function (d) { return bnD.indexOf(d); }).replace(/\D/g, ""), 10) || 0); }
  var base = +form.dataset.base, moq = +form.dataset.moq || 1, tiers = JSON.parse(form.dataset.tiers || "[]");
  var inputs = [].slice.call(form.querySelectorAll("input[name^=q_]"));
  var ladder = [].slice.call(document.querySelectorAll(".fx-ladder li"));
  var el = function (k) { return form.querySelector("[data-" + k + "]"); };
  function priceAt(q) { return tiers.reduce(function (p, t) { return q >= t.min ? t.price : p; }, base); }
  function update() {
    var qty = 0, extra = 0;
    inputs.forEach(function (i) { var n = num(i.value); qty += n; extra += n * (+i.dataset.delta || 0); i.parentNode.classList.toggle("on", n > 0); });
    var unit = priceAt(qty), next = tiers.filter(function (t) { return t.min > Math.max(qty, moq); })[0];
    el("qty").textContent = bn(qty);
    el("total").textContent = taka(qty * unit + extra);
    el("unit").textContent = qty ? "প্রতি পিস " + taka(unit) : "";
    var hint = el("hint");
    hint.className = qty >= moq ? "ok" : "";
    hint.textContent = !qty ? "ঘরে পিস লিখুন, মোট দাম নিচে দেখাবে।"
      : qty < moq ? "সর্বনিম্ন " + bn(moq) + " পিস। আর " + bn(moq - qty) + " পিস লাগবে।"
      : next ? "আর " + bn(next.min - qty) + " পিস নিলে প্রতি পিস " + taka(next.price) + "।" : "সর্বনিম্ন পিস পূরণ হয়েছে।";
    var cur = -1;
    ladder.forEach(function (li, i) { if (qty >= +li.dataset.min) cur = i; });
    ladder.forEach(function (li, i) { li.classList.toggle("on", i === cur); });
  }
  form.addEventListener("input", update);
  form.addEventListener("focusin", function (e) { if (e.target.select && e.target.name && e.target.name.indexOf("q_") === 0) e.target.select(); });
  form.querySelectorAll("[data-fill]").forEach(function (box) {
    box.hidden = false;
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      box.closest("[data-block]").querySelectorAll("input:not([disabled])").forEach(function (i) { i.value = +b.dataset.n ? b.dataset.n : ""; });
      update();
    });
  });
  form.addEventListener("submit", function () { var b = form.querySelector(".fx-sum button"); setTimeout(function () { b.disabled = true; }, 0); });
  window.addEventListener("pageshow", function () { form.querySelector(".fx-sum button").disabled = false; update(); });
  update();
})();
