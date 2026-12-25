// ডিপ্লয়ের আগে public/-এর CSS আর JS ছোট করা (মন্তব্য, ফাঁকা বাদ) — শুধু CI-তে চলে, repo-র ফাইল পড়ার মতোই থাকে।
// esbuild না পেলে বা কোনো ফাইলে ভুল হলে সেই ফাইল আগের মতো থাকে — ডিপ্লয় আটকায় না।
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";

let esbuild;
try { esbuild = await import("esbuild"); } catch { console.log("esbuild নেই — ছোট করা বাদ"); process.exit(0); }

const roots = ["public/css", "public/js", "public/custom-themes"];
const files = [];
const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); statSync(p).isDirectory() ? walk(p) : /\.(css|js)$/.test(n) && !/\.min\./.test(n) && files.push(p); } };
for (const r of roots) { try { walk(r); } catch { /* ফোল্ডার নেই */ } }

let before = 0, after = 0;
for (const f of files) {
  const src = readFileSync(f, "utf8");
  try {
    const out = await esbuild.transform(src, { loader: f.endsWith(".css") ? "css" : "js", minify: true, target: f.endsWith(".css") ? ["chrome90", "safari14"] : "es2017", legalComments: "none" });
    if (out.code.length < src.length) { writeFileSync(f, out.code); before += src.length; after += out.code.length; }
  } catch (e) { console.log(`ছোট করা গেল না (আগের মতো থাকল): ${f} — ${String(e.message).split("\n")[0]}`); }
}
console.log(`${files.length}টা ফাইল: ${Math.round(before / 1024)}KB → ${Math.round(after / 1024)}KB`);
