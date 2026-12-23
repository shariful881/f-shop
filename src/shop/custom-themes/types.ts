/**
 * কাস্টম থিম — একটা ক্লায়েন্টের নিজের ডিজাইন।
 * পুরো সিস্টেম (অর্ডার, চেকআউট, অ্যাডমিন, কুরিয়ার…) সবার মতো; শুধু চেহারা আলাদা।
 * যা বদলানো হয়নি তা মূল থিম (`base`) থেকে আসে — তাই আমাদের নতুন পেজ/ফিচার কাস্টম সাইটেও নিজে আসে।
 */
import type { FC } from "hono/jsx";
import type { Product, HomeSection } from "../lib/products";
import type { Settings } from "../lib/settings";
import type { Cfg } from "../lib/theme-config";
import type { NavCat, NavPage } from "../views/pro";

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
};

export type HeaderProps = { s: Settings; cfg: Cfg; cartCount: number; nav: NavCat[]; q?: string; pages?: NavPage[] };
export type FooterProps = { s: Settings; cfg: Cfg; nav: NavCat[]; pages?: NavPage[] };
export type HomeProps = { s: Settings; cfg: Cfg; sections: HomeSection[]; picked: Map<number, Product>; latest: Product[] };
export type CardProps = { p: Product; cfg?: Cfg };

/** ভিউ — যেটা দেওয়া নেই সেটা মূল থিমের */
export type CustomThemeViews = {
  Header?: FC<HeaderProps>;
  Footer?: FC<FooterProps>;
  Home?: FC<HomeProps>;
  Card?: FC<CardProps>;
};
