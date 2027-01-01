import type { CustomThemeMeta } from "../types";
import guddi from "../guddi/meta";

/**
 * ইনারমহল — ইন্ডিয়ান ব্রা ও প্যান্টির নিজের ব্র্যান্ড (আগে রজনী ফ্যাশনের দোকানে "guddi" নামে ছিল)।
 * চেহারা আর পণ্যের পেজ ../guddi থেকে (skin); হোম নিজের (theme.tsx): সব পণ্য সাজানো, অর্ডার ফর্ম নেই।
 * catalog নয়, কারণ তাতে /p/slug লিংক /slug-এ চলে যায়; বিজ্ঞাপনে /p/ লিংকই থাকছে।
 */
const meta: CustomThemeMeta = { ...guddi, key: "innermohol", name: "ইনারমহল", skin: "guddi", single: false, homeAll: true,
  logo: "/custom-themes/innermohol/logo.svg", icon: "/custom-themes/innermohol/icon.png", share: "/custom-themes/innermohol/share.jpg",
};
export default meta;
