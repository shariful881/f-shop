"""কাস্টম থিমের "fast" CSS বানানো: পেজগুলোতে যেসব নিয়ম সত্যি লাগে শুধু সেগুলো → src/shop/custom-themes/<key>/critical.ts
চালানো: লোকাল সাইট চালু রেখে  python3 scripts/critical-css.py <key> <দোকানের slug> <পেজ> [<পেজ>…]
যেমন:  python3 scripts/critical-css.py dreamdolna demoshop / /products /categories/chair-dolna /products/Golapi-18-Inch-baby-Dolna /cart
পুরো CSS পরে এমনিই আসে, তাই এটা পুরনো হলেও পেজ ভাঙে না — শুধু প্রথম মুহূর্তের চেহারা পুরনো থাকে। লাগে: playwright, esbuild।"""
import json, os, subprocess, sys
from playwright.sync_api import sync_playwright

key, shop, *pages = sys.argv[1:]
JS = r"""() => {
  const clean = (s) => s.replace(/::[\w-]+(\([^)]*\))?/g, "").replace(/:(hover|focus-within|focus-visible|focus|active|checked|disabled|visited|target|before|after|invalid|placeholder-shown|open)\b/g, "") .replace(/\.(on|open|show|has-sheet|sheet-open|active)(?![\w-])/g, "").replace(/\s*([>+~])\s*(?![^(]*\))/g, "$1").replace(/(^|[\s>+~])(?=$|[>+~])/g, "$1*");
  const split = (s) => { const r = []; let d = 0, c = ""; for (const ch of s) { if (ch === "(" || ch === "[") d++; if (ch === ")" || ch === "]") d--; if (ch === "," && !d) { r.push(c); c = ""; } else c += ch; } r.push(c); return r.map((x) => x.trim()); };
  const hit = (s) => { try { return !!document.querySelector(clean(s)); } catch { return true; } };
  const walk = (rules) => [...rules].map((r) => {
    if (r instanceof CSSStyleRule) return { s: split(r.selectorText).map((x) => [x, hit(x)]), b: r.style.cssText };
    if (r instanceof CSSKeyframesRule) return { k: r.name, t: r.cssText };
    if (r.cssRules) return { a: r.cssText.slice(0, r.cssText.indexOf("{")).trim(), c: walk(r.cssRules) };
    return { t: r.cssText };
  });
  return [...document.styleSheets].filter((x) => x.href && !x.href.includes("fonts.g") && x.ownerNode.closest("head")).map((x) => ({ h: x.href.split("?")[0], r: walk(x.cssRules) }));
}"""

def merge(a, b):
    for x, y in zip(a, b):
        if "s" in x: x["s"] = [[s, h or k] for (s, h), (_, k) in zip(x["s"], y["s"])]
        elif "c" in x: merge(x["c"], y["c"])

def out(rules):
    r = ""
    for x in rules:
        if "s" in x:
            s = [s for s, h in x["s"] if h]
            if s and x["b"]: r += f'{",".join(s)}{{{x["b"]}}}\n'
        elif "c" in x:
            c = out(x["c"])
            if c: r += f'{x["a"]}{{{c}}}\n'
        else: r += x["t"] + "\n"
    return r

with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={"width": 412, "height": 823})
    c.add_cookies([{"name": "dev_shop", "value": shop, "url": "http://localhost:8000"}])
    # অর্ডারের পরের /thanks পেজও ধরতে: LO=ORD-1001 (লোকালে আগে একটা অর্ডার দিয়ে)
    if os.environ.get("LO"): c.add_cookies([{"name": "lo", "value": os.environ["LO"], "url": "http://localhost:8000"}])
    pg = c.new_page(); total = None
    for u in pages:
        pg.goto("http://localhost:8000" + u, wait_until="load"); pg.wait_for_timeout(400)
        got = pg.evaluate(JS)
        if total is None: total = got
        else:
            assert [x["h"] for x in got] == [x["h"] for x in total], u
            for x, y in zip(total, got): merge(x["r"], y["r"])
    b.close()
css = "".join(out(x["r"]) for x in total)
# অ্যানিমেশন: যেটার নাম কোথাও ব্যবহার হয় না সেটা বাদ
import re
for m in re.findall(r"@keyframes ([\w-]+)", css):
    if len(re.findall(rf"(?<!@keyframes )\b{re.escape(m)}\b", css)) == 0: css = re.sub(rf"@keyframes {re.escape(m)} \{{(?:[^{{}}]*\{{[^{{}}]*\}})*[^{{}}]*\}}\n?", "", css)
small = subprocess.run(["node", "-e", "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>process.stdout.write(require('esbuild').transformSync(s,{loader:'css',minify:true,target:['chrome90','safari14']}).code))"], input=css, capture_output=True, text=True, check=True).stdout.strip()
assert "</" not in small
open(f"src/shop/custom-themes/{key}/critical.ts", "w").write("/** scripts/critical-css.py বানায়, হাতে বদলাবেন না */\nexport const CRITICAL = " + json.dumps(small, ensure_ascii=False) + ";\n")
print(len(css), "→", len(small))
