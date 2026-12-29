import { beforeEach, describe, expect, it } from "vitest";
import { orderSrc, srcFromReferer, srcFromUrl } from "../src/shop/lib/order-source";
import { adminBrowser, Browser, DB, resetDb } from "./helpers";

beforeEach(resetDb);

const last = () => DB.prepare("SELECT id, src, src_campaign FROM orders ORDER BY id DESC LIMIT 1").first<{ id: number; src: string | null; src_campaign: string | null }>();

describe("উৎস চেনা (লিংক আর referer)", () => {
  it("বিজ্ঞাপনের চিহ্ন", () => {
    expect(srcFromUrl("https://s.test/p?utm_source=google&utm_medium=video&utm_campaign=Semiz_3pc")).toEqual({ src: "google", camp: "semiz_3pc" });
    expect(srcFromUrl("https://s.test/p?gclid=abc")).toEqual({ src: "google", camp: null });
    expect(srcFromUrl("https://s.test/p?fbclid=IwAR1")).toEqual({ src: "facebook", camp: null });
    expect(srcFromUrl("https://s.test/p?utm_source=ig")).toEqual({ src: "facebook", camp: null });
    expect(srcFromUrl("https://s.test/p?ttclid=x")).toEqual({ src: "tiktok", camp: null });
    expect(srcFromUrl("https://s.test/p?utm_source=Newsletter!")).toEqual({ src: "newsletter", camp: null });
    expect(srcFromUrl("https://s.test/p")).toBeNull();
    expect(srcFromUrl("not a url")).toBeNull();
  });

  it("চিহ্ন ছাড়া অন্য সাইট থেকে", () => {
    expect(srcFromReferer("https://www.google.com/", "s.test")?.src).toBe("search");
    expect(srcFromReferer("https://l.facebook.com/l.php", "s.test")?.src).toBe("facebook");
    expect(srcFromReferer("https://m.youtube.com/", "s.test")?.src).toBe("youtube");
    expect(srcFromReferer("https://blog.example.com/", "s.test")?.src).toBe("other");
    expect(srcFromReferer("https://s.test/other-page", "s.test")).toBeNull();
  });

  it("অর্ডারের পাতার চিহ্ন আগে, তারপর কুকি, নইলে সরাসরি", () => {
    expect(orderSrc("https://s.test/p?gclid=1", { src: "facebook", camp: null }).src).toBe("google");
    expect(orderSrc("https://s.test/p", { src: "facebook", camp: null }).src).toBe("facebook");
    expect(orderSrc("", null).src).toBe("direct");
  });
});

describe("অর্ডারে উৎস সেভ", () => {
  it("Google বিজ্ঞাপন থেকে এসে অন্য পাতায় ঘুরে অর্ডার দিলেও Google থাকে", async () => {
    const b = new Browser();
    await b.get("/?utm_source=google&utm_medium=video&utm_campaign=semiz_3pc_demandgen");
    await b.get("/"); // চিহ্ন ছাড়া পাতা
    expect((await b.order()).status).toBe(303);
    const o = (await last())!;
    expect(o.src).toBe("google");
    expect(o.src_campaign).toBe("semiz_3pc_demandgen");
  });

  it("পরে Facebook বিজ্ঞাপনে ক্লিক করলে Facebook (শেষ বিজ্ঞাপনের ক্লিক)", async () => {
    const b = new Browser();
    await b.get("/?gclid=g1");
    await b.get("/?fbclid=IwAR_test");
    await b.order({ phone: "01712345601" });
    expect((await last())!.src).toBe("facebook");
  });

  it("চিহ্ন ছাড়া এলে সরাসরি; অর্ডারের পাতার লিংকে চিহ্ন থাকলে সেটাই", async () => {
    const b = new Browser();
    await b.get("/");
    await b.order({ phone: "01712345602" });
    expect((await last())!.src).toBe("direct");

    const b3 = new Browser();
    await b3.fetch("/order", {
      method: "POST",
      headers: { referer: "https://shop.test/p/demo?ttclid=t1" },
      body: new URLSearchParams({ source: "landing", product_id: "1", name: "করিম", phone: "01712345604", address: "বাসা ১, রোড ২, ধানমন্ডি, ঢাকা", area: "inside", note: "" }),
    });
    expect((await last())!.src).toBe("tiktok");
  });

  it("সার্চ থেকে আসা ক্রেতা পরে চিহ্ন ছাড়া অন্য সাইট ঘুরে এলে উৎস বদলায় না", async () => {
    const b = new Browser();
    await b.fetch("/", { headers: { referer: "https://www.google.com/" } });
    await b.fetch("/", { headers: { referer: "https://blog.example.com/" } });
    await b.order({ phone: "01712345605" });
    expect((await last())!.src).toBe("search");
  });

  it("প্যানেলে চিহ্ন, ফিল্টার আর রিপোর্ট", async () => {
    const g = new Browser();
    await g.get("/?gclid=g2");
    await g.order({ phone: "01712345606" });
    const f = new Browser();
    await f.get("/?fbclid=f2");
    await f.order({ phone: "01712345607" });

    const a = await adminBrowser();
    const all = await (await a.get("/admin/orders?status=new")).text();
    expect(all).toContain('class="ot-src src-google"');
    expect(all).toContain('class="ot-src src-facebook"');
    expect(all).toContain("সব উৎস");

    const onlyG = await (await a.get("/admin/orders?status=new&src=google")).text();
    expect(onlyG).toContain("01712345606");
    expect(onlyG).not.toContain("01712345607");
    expect(onlyG).toContain("src=google"); // ট্যাবের লিংকে ফিল্টার থাকে

    const bad = await a.get("/admin/orders?status=new&src=%27%20OR%201%3D1");
    expect(bad.status).toBe(200);

    const rep = await (await a.get("/admin/reports?range=today")).text();
    expect(rep).toContain("অর্ডার কোথা থেকে এল");
    expect(rep).toContain('class="ot-src src-google"');

    const id = (await last())!.id;
    const detail = await (await a.get(`/admin/orders/${id}`)).text();
    expect(detail).toContain('class="ot-src src-facebook"');
  });
});
