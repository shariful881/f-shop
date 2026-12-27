import { beforeEach, describe, expect, it } from "vitest";
import { adminBrowser, Browser, DB, lastOrder, resetDb } from "./helpers";

beforeEach(resetDb);

const free = (id: number) => DB.prepare("UPDATE products SET free_delivery = 1 WHERE id = ?").bind(id).run();

describe("পণ্যভিত্তিক ফ্রি ডেলিভারি", () => {
  it("ফ্রি পণ্যের অর্ডারে ঢাকার বাইরেও চার্জ ৳০, ফর্মে লেখা দেখায়", async () => {
    await free(1);
    const slug = (await DB.prepare("SELECT slug FROM products WHERE id = 1").first<{ slug: string }>())!.slug;
    const b = new Browser();
    const page = await (await b.get(`/p/${slug}`)).text();
    expect(page).toContain("এই পণ্যে ডেলিভারি চার্জ ফ্রি");
    expect(page).toContain('data-outside="0"');
    expect((await b.order({ area: "outside" })).status).toBe(303);
    const o = (await lastOrder())!;
    expect(o.delivery_charge).toBe(0);
    expect(o.total).toBe(o.subtotal);
  });

  it("সাথে চার্জের পণ্য থাকলে সাধারণ চার্জ", async () => {
    await free(1);
    const other = (await DB.prepare("SELECT id FROM products WHERE id != 1 AND is_active = 1 LIMIT 1").first<{ id: number }>())!.id;
    const b = new Browser();
    await b.post("/cart/add", { product_id: 1 }, { accept: "application/json" });
    await b.post("/cart/add", { product_id: other }, { accept: "application/json" });
    expect((await b.order({ source: "cart", area: "outside", phone: "01712345679" })).status).toBe(303);
    expect((await lastOrder())!.delivery_charge).toBe(130);
  });

  it("পণ্য এডিটে টিক দিয়ে চালু, তালিকায় ব্যাজ", async () => {
    const a = await adminBrowser();
    const edit = await (await a.get("/admin/products/1/edit")).text();
    expect(edit).toContain('name="free_delivery"');
    await free(1);
    expect(await (await a.get("/admin/products")).text()).toContain("ফ্রি ডেলিভারি");
  });
});
