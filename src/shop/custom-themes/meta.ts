/**
 * সব কাস্টম থিমের তথ্য (ভিউ ছাড়া)। নতুন থিম: নিচে একটা ইমপোর্ট আর তালিকায় এক লাইন।
 * ভিউগুলো ./index.tsx-এ।
 */
import type { CustomThemeMeta } from "./types";
import namuna from "./namuna/meta";
import semiz from "./semiz/meta";
import femitex from "./femitex/meta";
import dreamdolna from "./dreamdolna/meta";
import guddi from "./guddi/meta";
import innermohol from "./innermohol/meta";

export const CUSTOM_META: Record<string, CustomThemeMeta> = Object.fromEntries([namuna, semiz, femitex, dreamdolna, guddi, innermohol].map((m) => [m.key, m]));

/** দোকানের সেটিংসে Worker যে কাস্টম থিম বসিয়েছে (`_custom_theme`) — কোডে না থাকলে null */
export const customMetaOf = (s: Record<string, string>): CustomThemeMeta | null => {
  const k = s._custom_theme;
  return k && Object.prototype.hasOwnProperty.call(CUSTOM_META, k) ? CUSTOM_META[k]! : null;
};

export const CUSTOM_KEY_RE = /^[a-z][a-z0-9-]{1,29}$/;
