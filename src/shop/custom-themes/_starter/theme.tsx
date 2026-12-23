/**
 * নতুন থিমের শুরু। যে অংশ বদলাবেন শুধু সেটা দিন — বাকিটা মূল থিম থেকে আসবে।
 * মূল অংশ ব্যবহার করতে: import { StoreHeader, StoreFooter, StoreHome } from "../../views/pro";
 */
import type { CustomThemeViews } from "../types";

const views: CustomThemeViews = {
  // Header: (p) => <StoreHeader {...p} />,
  // Footer: (p) => <StoreFooter {...p} />,
  // Home: (p) => <StoreHome {...p} />,
  // Card: ({ p, cfg }) => <ProductCard p={p} cfg={cfg} />,   // ProductCard → BaseProductCard (views/shop)
};
export default views;
