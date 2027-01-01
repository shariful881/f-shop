/**
 * সব কাস্টম থিমের ভিউ। নতুন থিম: নিচে একটা ইমপোর্ট আর তালিকায় এক লাইন (meta.ts-এও)।
 * নিয়ম ও ধাপ: ./README.md
 */
import { customMetaOf } from "./meta";
import type { CustomThemeMeta, CustomThemeViews } from "./types";
import namuna from "./namuna/theme";
import semiz from "./semiz/theme";
import femitex from "./femitex/theme";
import dreamdolna from "./dreamdolna/theme";
import guddi from "./guddi/theme";
import innermohol from "./innermohol/theme";

const VIEWS: Record<string, CustomThemeViews> = { namuna, semiz, femitex, dreamdolna, guddi, innermohol };

export type CustomTheme = CustomThemeMeta & CustomThemeViews;

/** এই দোকানে চালু কাস্টম থিম (ভিউসহ), না থাকলে null */
export function customThemeOf(s: Record<string, string>): CustomTheme | null {
  const m = customMetaOf(s);
  return m ? { ...m, ...(VIEWS[m.key] ?? {}) } : null;
}

/** কার্ডের জন্য — ProductCard শুধু cfg পায় (cfg._ct = key) */
export function customCardOf(cfg?: Record<string, string>): CustomThemeViews["Card"] | undefined {
  const k = cfg?._ct;
  return k ? VIEWS[k]?.Card : undefined;
}
