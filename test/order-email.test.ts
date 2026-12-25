import { beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, DB, resetDb } from "./helpers";
import { orderEmailTargets, orderMail } from "../src/shop/lib/order-email";

beforeEach(async () => { await resetDb(); });

describe("নতুন অর্ডারের ইমেইল", () => {
  it("ঠিকানা: বৈধগুলো, ৩টা পর্যন্ত, একই একবার", () => {
    expect(orderEmailTargets("A@Gmail.com, bad, a@gmail.com; b@x.co c@y.org d@z.net")).toEqual(["a@gmail.com", "b@x.co", "c@y.org"]);
    expect(orderEmailTargets("")).toEqual([]);
    expect(orderEmailTargets(undefined)).toEqual([]);
  });

  it("ইমেইলে অর্ডার নং, ক্রেতা, মোবাইল, ঠিকানা, পণ্য, মোট আর প্যানেলের বোতাম", () => {
    const m = orderMail("সেমিজ কালেকশন", {
      orderNo: "ORD-1001", name: "রহিমা", phone: "01812345678", address: "মিরপুর ১০", area: "ঢাকার ভিতরে",
      items: [{ name: "৩ পিস কম্বো", variant: "M", qty: 1, price: 999 }], total: 1079, adminUrl: "https://shop.test/admin/orders/1",
    }, "01300901666", "https://sellxbd.com");
    expect(m.subject).toBe("🛍️ নতুন অর্ডার ORD-1001 — রহিমা, ৳1,079");
    for (const x of ["ORD-1001", "রহিমা", "01812345678", "মিরপুর ১০", "৩ পিস কম্বো", "৳1,079", "https://shop.test/admin/orders/1", "tel:01812345678", "https://wa.me/8801812345678"]) expect(m.html).toContain(x);
    expect(m.text).toContain("ORD-1001");
  });

  it("কুরিয়ার রেকর্ড: সফলতা, নতুন ক্রেতা, চাবি নেই", () => {
    const base = { orderNo: "ORD-1", name: "ক", phone: "01812345678", address: "ঠ", area: "এ", items: [{ name: "প", qty: 1, price: 100 }], total: 100, adminUrl: "https://x/a" };
    const good = orderMail("দোকান", { ...base, courier: { total: 10, success: 9, cancelled: 1, ratio: 90, source: "bdcourier", couriers: [{ key: "sf", name: "Steadfast", total: 10, success: 9, cancelled: 1, ratio: 90 }] } }, undefined, "https://sellxbd.com");
    for (const x of ["কুরিয়ার রেকর্ড", "ভালো ক্রেতা", "সফলতা 90%", "Steadfast", "9/10 সফল"]) expect(good.html).toContain(x);
    expect(orderMail("দোকান", { ...base, courier: { total: 0, success: 0, cancelled: 0, ratio: null, source: "x" } }, undefined, "u").html).toContain("নতুন ক্রেতা");
    expect(orderMail("দোকান", { ...base, courier: { total: 4, success: 1, cancelled: 3, ratio: 25, source: "x" } }, undefined, "u").html).toContain("ঝুঁকি বেশি");
    expect(orderMail("দোকান", { ...base, courier: "off" }, undefined, "u").html).toContain("API চাবি বসান");
    expect(orderMail("দোকান", { ...base, own: { delivered: 2, returned: 1, cancelled: 0, fake: 0, open: 0 } }, undefined, "u").html).toContain("আগে 2টা ডেলিভারি, 1টা ফেরত");
  });

  it("সেটিংসে ঠিকানা সেভ (অবৈধ বাদ); ঠিকানা থাকলেও অর্ডার ঠিকমতো হয়", async () => {
    const a = await adminBrowser();
    const page = await (await a.fetch("/admin/settings")).text();
    expect(page).toContain('name="order_email"');
    const form = new URLSearchParams({ site_name: "আমার দোকান", contact_phone: "01812345678", order_email: "Owner@Gmail.com, ভুল" });
    const r = await a.fetch("/admin/settings", { method: "POST", body: form });
    expect([200, 302, 303]).toContain(r.status);
    const row = await DB.prepare("SELECT value FROM settings WHERE key = 'order_email'").first<{ value: string }>();
    expect(row?.value).toBe("owner@gmail.com");
    const b = new Browser();
    await b.get("/");
    const res = await b.order();
    expect(res.status).toBe(303);
  });
});
