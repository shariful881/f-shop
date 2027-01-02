import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, DB, resetDb } from "./helpers";
import { gadsFeedCsv, orderGclid } from "../src/shop/lib/gads-offline";

beforeEach(resetDb);
afterEach(() => DB.prepare("DELETE FROM settings WHERE key IN ('gads_conv_name','gads_feed_key')").run());

const key = async () => (await DB.prepare("SELECT value FROM settings WHERE key = 'gads_feed_key'").first<{ value: string }>())?.value ?? "";

describe("Google Ads অফলাইন কনভার্সন (সার্ভার থেকে)", () => {
  it("সেভ করলে গোপন লিংক তৈরি হয়; শুধু কনফার্ম/শিপড Google অর্ডার যায়", async () => {
    const a = await adminBrowser();
    await a.post("/admin/settings/tracking", { gads_conv_name: "Confirmed Order", fb_graph_version: "v26.0" });
    const k = await key();
    expect(k).toMatch(/^[a-f0-9]{32}$/);
    const page = await (await a.get("/admin/settings/tracking")).text();
    expect(page).toContain("/gads/orders.csv");
    expect(page).toContain(`value="${k}"`);

    const b1 = new Browser();
    await b1.get("/?gclid=Cj0KCQconfirmed_1");
    await b1.order({ phone: "01712345601" });
    const b2 = new Browser();
    await b2.get("/?gclid=Cj0KCQfake_2");
    await b2.order({ phone: "01712345602" });
    const b3 = new Browser();
    await b3.order({ phone: "01712345603" }); // Google ছাড়া
    const rows = (await DB.prepare("SELECT id, order_no, phone FROM orders ORDER BY id").all<{ id: number; order_no: string; phone: string }>()).results;
    await DB.prepare("UPDATE orders SET status = 'confirmed' WHERE phone IN ('01712345601','01712345603')").run();
    await DB.prepare("UPDATE orders SET status = 'fake' WHERE phone = '01712345602'").run();

    const res = await new Browser().get(`/gads/${k}.csv`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    const csv = await res.text();
    const lines = csv.trim().split("\r\n");
    expect(lines[0]).toBe("Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency,Order ID");
    expect(lines.length).toBe(2);
    const mine = rows.find((r) => r.phone === "01712345601")!;
    expect(lines[1]).toMatch(new RegExp(`^Cj0KCQconfirmed_1,Confirmed Order,\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d\\+00:00,\\d+,BDT,${mine.order_no}$`));
    expect(csv).not.toContain("fake_2");
    expect(csv).not.toContain("0171234560");

    // Data Manager: /gads/orders.csv + ইউজারনেম/পাসওয়ার্ড (পাসওয়ার্ড = চাবি)
    const auth = (u: string, p: string) => ({ authorization: `Basic ${btoa(`${u}:${p}`)}` });
    expect((await new Browser().get("/gads/orders.csv")).status).toBe(401);
    expect((await new Browser().fetch("/gads/orders.csv", { headers: auth("sellxbd", "0".repeat(32)) })).status).toBe(401);
    const ok = await new Browser().fetch("/gads/orders.csv", { headers: auth("sellxbd", k) });
    expect(ok.status).toBe(200);
    expect(await ok.text()).toBe(csv);
  });

  it("ভুল বা পুরনো চাবিতে কিছুই দেখায় না; নতুন লিংক বানালে আগেরটা বন্ধ", async () => {
    expect((await new Browser().get(`/gads/${"0".repeat(32)}.csv`)).status).toBe(404);
    const a = await adminBrowser();
    await a.post("/admin/settings/tracking", { gads_conv_name: "Confirmed Order", fb_graph_version: "v26.0" });
    const k1 = await key();
    await a.post("/admin/settings/tracking", { gads_conv_name: "Confirmed Order", fb_graph_version: "v26.0" });
    expect(await key()).toBe(k1); // সাধারণ সেভে লিংক বদলায় না
    await a.post("/admin/settings/tracking", { gads_conv_name: "Confirmed Order", gads_feed_regen: "1", fb_graph_version: "v26.0" });
    const k2 = await key();
    expect(k2).not.toBe(k1);
    expect((await new Browser().get(`/gads/${k1}.csv`)).status).toBe(404);
    expect((await new Browser().get(`/gads/${k2}.csv`)).status).toBe(200);
  });

  it("পুরনো অর্ডারের ক্লিক আইডি পাতার লিংক থেকে; gbraid থাকলে gclid বাছে; কমা থাকলে উদ্ধৃতি", () => {
    expect(orderGclid({ click_id: null, source_url: "https://x.shop/p?gbraid=0AAAAbc123&gclid=Cj0old_1" })).toBe("Cj0old_1");
    expect(orderGclid({ click_id: "gbraid:0AAAAbc123", source_url: "https://x.shop/p?gbraid=0AAAAbc123" })).toBeNull();
    const csv = gadsFeedCsv([{ order_no: "ORD-1", total: 999.4, created_at: "2027-01-01 05:00:00", click_id: "gclid:Cj0abc_1", source_url: null }], "Order, Confirmed");
    expect(csv).toContain('Cj0abc_1,"Order, Confirmed",2027-01-01T05:00:00+00:00,999,BDT,ORD-1');
  });
});
