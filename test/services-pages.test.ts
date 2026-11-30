import { describe, expect, it } from "vitest";
import { SELF } from "cloudflare:test";
import { SERVICES } from "../src/platform/services";

const get = (path: string) => SELF.fetch(`https://ourdomain.com${path}`, { redirect: "manual" });

describe("ওয়েবসাইট সার্ভিস পেজ", () => {
  it("/services-এ ৫টা সার্ভিসের লিংক, মেনু আর sitemap-এ আছে", async () => {
    expect(SERVICES.length).toBe(5);
    const r = await get("/services");
    expect(r.status).toBe(200);
    const html = await r.text();
    for (const s of SERVICES) expect(html).toContain(`/services/${s.slug}`);
    expect(html).toContain('"@type":"ItemList"');
    expect(await (await get("/")).text()).toContain('href="/services"');
    const map = await (await get("/sitemap.xml")).text();
    for (const s of SERVICES) expect(map).toContain(`/services/${s.slug}</loc>`);
  });

  it("প্রতিটা সার্ভিসের নিজের পেজ: শিরোনাম, প্যাকেজ, Service আর FAQ স্ট্রাকচার্ড ডাটা, canonical", async () => {
    for (const s of SERVICES) {
      const r = await get(`/services/${s.slug}`);
      expect(r.status, s.slug).toBe(200);
      const html = await r.text();
      expect(html).toContain(s.title);
      expect(html).toContain(s.h1);
      for (const p of s.packages) expect(html).toContain(p.name);
      expect(html).toContain('"@type":"Service"');
      expect(html).toContain('"@type":"FAQPage"');
      expect(html).toContain(`/services/${s.slug}"`);
    }
    expect((await get("/services/nope")).status).toBe(404);
  });
});
