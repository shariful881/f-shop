import type { CustomThemeMeta } from "../types";
import guddi from "../guddi/meta";

/**
 * ইনারমহল — ইন্ডিয়ান ব্রা ও প্যান্টির নিজের ব্র্যান্ড (আগে রজনী ফ্যাশনের দোকানে "guddi" নামে ছিল)।
 * চেহারা আর ভিউ ../guddi থেকে (skin)। শুরু শুধু গুড্ডি কম্বো দিয়ে; পরে আরও পণ্য এলে single → catalog।
 */
const meta: CustomThemeMeta = { ...guddi, key: "innermohol", name: "ইনারমহল", skin: "guddi",
  logo: "/custom-themes/innermohol/logo.svg", icon: "/custom-themes/innermohol/icon.png", share: "/custom-themes/innermohol/share.jpg",
};
export default meta;
