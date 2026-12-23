import type { CustomThemeMeta } from "../types";

/** নমুনা কাস্টম থিম — নতুন ক্লায়েন্টের থিম বানানোর উদাহরণ (প্রিমিয়াম বুটিক ধাঁচ) */
const meta: CustomThemeMeta = {
  key: "namuna",
  name: "নমুনা বুটিক",
  base: "pro",
  css: true,
  cfg: { header_layout: "inline", per_row_desktop: "4", per_row_mobile: "2", img_ratio: "4/5", card_style: "shadow" },
};
export default meta;
