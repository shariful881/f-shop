/**
 * কাস্টম থিম — একটা ক্লায়েন্টের নিজের ডিজাইন।
 * পুরো সিস্টেম (অর্ডার, চেকআউট, অ্যাডমিন, কুরিয়ার…) সবার মতো; শুধু চেহারা আলাদা।
 * যা বদলানো হয়নি তা মূল থিম (`base`) থেকে আসে — তাই আমাদের নতুন পেজ/ফিচার কাস্টম সাইটেও নিজে আসে।
 */
import type { FC } from "hono/jsx";
import type { Product, HomeSection, Variant } from "../lib/products";
import type { FormState } from "../views/shop";
import type { Settings } from "../lib/settings";
import type { Cfg } from "../lib/theme-config";
import type { NavCat, NavPage } from "../views/pro";
import type { Buyer, Rule } from "../lib/wholesale";
import type { Order, OrderItem } from "../lib/orders";

export type BaseTheme = "pro" | "classic" | "minimal" | "bold";

/** ভিউ ছাড়া তথ্য — থিম এডিটর/সেটিংস এটা পড়ে (ভিউ ইমপোর্ট করলে চক্র হয়, তাই আলাদা ফাইল) */
export type CustomThemeMeta = {
  /** ফোল্ডারের নাম = সুপার অ্যাডমিনের প্রজেক্টের key (ইংরেজি ছোট হাতের অক্ষর, সংখ্যা, -) */
  key: string;
  /** দোকানদারকে যে নামে দেখাবে */
  name: string;
  /** কোন মূল থিমের উপর বসানো */
  base: BaseTheme;
  /** থিম এডিটরের শুরুর মান (রং, হেডারের ধরন, কলাম…) — দোকানদার পরে বদলাতে পারে */
  cfg?: Partial<Cfg>;
  /** public/custom-themes/<key>/style.css লোড হবে */
  css?: boolean;
  /** অন্য প্রজেক্টের চেহারা ব্যবহার করলে তার key — css ফাইল আর body-র ct-<key> ক্লাস সেখান থেকে */
  skin?: string;
  /** থিমের নিজের লোগো, ট্যাবের আইকন আর শেয়ারের ছবি (public-এর পথ) — অ্যাডমিনে নিজেরটা দিলে সেটাই আগে */
  logo?: string;
  icon?: string;
  share?: string;
  /**
   * এক পণ্যের সাইট: হোম পেজেই দোকানের প্রথম চালু পণ্যের ল্যান্ডিং (অর্ডার ফর্মসহ) দেখায়।
   * বিজ্ঞাপনের লিংক সরাসরি sitename.com — আলাদা /p/... লাগে না।
   */
  single?: boolean;
  /** single-এর সাথে: যে চালু পণ্যের slug-এ এই লেখা আছে সেটাই হোমে; না থাকলে সাধারণ হোম (অন্য পণ্য হোমে ওঠে না) */
  featured?: string;
  /**
   * কয়েকটা পণ্যের সাইট: হোম পেজে সব চালু পণ্যের তালিকা (Home পায় `all`), প্রতিটা পণ্যের নিজের পেজ
   * (/p/slug আর /product/slug দুটোই) = থিমের Landing, সাথে অন্য পণ্যগুলো (`siblings`)। নতুন পণ্য যোগ করলে নিজে আসে।
   */
  catalog?: boolean;
  /** হোমে সব চালু পণ্য (Home পায় `all`), কিন্তু পণ্যের লিংক /p/slug-ই থাকে */
  homeAll?: boolean;
  /**
   * পাইকারি (B2B) সাইট: দাম আর অর্ডার শুধু নিবন্ধিত দোকানদারের জন্য; এক পণ্যের অনেক সাইজ-রং একসাথে,
   * সর্বনিম্ন পিস আর দামের ধাপ। কোড: lib/wholesale.ts, routes/wholesale.tsx, views/wholesale.tsx।
   */
  wholesale?: boolean;
  /**
   * পুরনো সাইটের লিংক হুবহু রাখা (যেমন StoreX থেকে আসা দোকান): /products/Slug (বড়-ছোট হাতের অক্ষরসহ),
   * /categories/slug, /pages/slug, /blogs। আমাদের নিজের /product, /p, /c, /page, /blog সেখানে ৩০১ যায়।
   * পণ্যের পেজ = থিমের Landing। কোড: lib/old-urls.ts।
   */
  urls?: "storex";
  /** Pixel, CAPI আর ক্যাটালগ ফিডে পণ্যের আইডি = SKU (পুরনো ক্যাটালগ অ্যাড যেন মেলে) */
  skuIds?: boolean;
  /**
   * সারা দেশে এক চার্জ: ঢাকার ভিতরে আর বাইরে চার্জ আর সময় একই হলে ক্রেতাকে এলাকা বাছতে হয় না, এক সারিতে
   * "সারা বাংলাদেশ" দেখায়। সেটিংসে আলাদা করলে দুই ঘর নিজে ফিরে আসে। কোড: lib/settings.ts oneArea()।
   */
  oneArea?: boolean;
  /** আগের সাইটের যেসব ঠিকানার আর পেজ নেই → কোথায় যাবে (৩০২, query সহ) */
  moved?: Record<string, string>;
  /**
   * দ্রুত লোড: পেজের দরকারি CSS HTML-এর ভেতরেই যায় আর পুরো CSS ফাইলগুলো পরে, পেজ না আটকে আসে;
   * ফন্ট নিজের সার্ভার থেকে (চাবি = theme-config-এর ফন্ট; অন্য ফন্ট বাছলে আগের মতো Google থেকে)।
   * css বানানো হয় scripts/critical-css.py দিয়ে — থিমের CSS বা পেজের গঠন বদলালে আবার চালাতে হয়।
   */
  fast?: { css: string; fonts: Record<string, string> };
  /** শুধু নিজের আসল ডোমেইনে (host) বসানো কোড: Search Console যাচাই আর Microsoft Clarity */
  site?: { host: string; gsc?: string; clarity?: string };
};

export type HeaderProps = { s: Settings; cfg: Cfg; cartCount: number; nav: NavCat[]; q?: string; pages?: NavPage[] };
export type FooterProps = { s: Settings; cfg: Cfg; nav: NavCat[]; pages?: NavPage[] };
export type HomeProps = { s: Settings; cfg: Cfg; sections: HomeSection[]; picked: Map<number, Product>; latest: Product[]; all?: Product[]; buyer?: Buyer | null; rules?: Map<number, Rule> };
/** ল্যান্ডিং পেজ (/p/slug, আর single থিমে হোম পেজ) — অর্ডার ফর্ম ভুল হলে এটাই আবার আসে */
export type LandingProps = { p: Product; variants?: Variant[]; settings: Settings; form?: FormState; closed?: string; cfg?: Cfg; reviews?: unknown; siblings?: Product[]; /** single থিমে হোম পেজে দেখানো হচ্ছে */ home?: boolean };
export type CardProps = { p: Product; cfg?: Cfg };
/** ধন্যবাদ পেজ (/thanks) — images: পণ্যের id → ছবির চাবি (না থাকলে null) */
export type ThanksProps = { order: Order; items: OrderItem[]; settings: Settings; images?: Record<number, string | null>; /** চালু পণ্যগুলো ("urls" ধরনের দোকানে) */ others?: Product[] };
/** ক্যাটাগরি আর সব পণ্যের তালিকা (খোঁজার ফল মূল থিমের) — activeId না থাকলে সব পণ্য */
export type ListingProps = { title: string; products: Product[]; nav: NavCat[]; activeId?: number; cartCount: number; pageNo: number; pages: number; image?: string | null; description?: string };

/** ভিউ — যেটা দেওয়া নেই সেটা মূল থিমের */
export type CustomThemeViews = {
  Header?: FC<HeaderProps>;
  Footer?: FC<FooterProps>;
  Home?: FC<HomeProps>;
  Card?: FC<CardProps>;
  Landing?: FC<LandingProps>;
  Listing?: FC<ListingProps>;
  Thanks?: FC<ThanksProps>;
};
