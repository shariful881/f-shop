import type { MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import type { AppEnv } from "../env";
import { isHttps } from "../lib/http";
import { CLICK_COOKIE, CLICK_DAYS, SRC_COOKIE, SRC_DAYS, clickIdFromUrl, decodeSrc, encodeSrc, srcFromReferer, srcFromUrl, validClickId } from "../lib/order-source";

/**
 * অর্ডারের উৎসের কুকি (sx_src, ৭ দিন): বিজ্ঞাপনের ক্লিক (gclid/fbclid/ttclid/utm_source) এলে সবসময় নতুন করে বসে;
 * অন্য সাইট থেকে চিহ্ন ছাড়া এলে শুধু কুকি খালি থাকলে। c.var.src-এ বর্তমান মান।
 */
export const srcCookie: MiddlewareHandler<AppEnv> = async (c, next) => {
  let cur = decodeSrc(getCookie(c, SRC_COOKIE));
  if (c.req.method === "GET") {
    const url = new URL(c.req.url);
    const fresh = srcFromUrl(c.req.url) ?? (cur ? null : srcFromReferer(c.req.header("referer"), url.hostname));
    if (fresh && (!cur || encodeSrc(fresh) !== encodeSrc(cur))) {
      cur = fresh;
      setCookie(c, SRC_COOKIE, encodeSrc(fresh), { path: "/", maxAge: SRC_DAYS * 86400, sameSite: "Lax", secure: isHttps(c), httpOnly: true });
    }
  }
  // Google-এর ক্লিকের চিহ্ন: নতুন ক্লিক এলে বদলায়
  let click = validClickId(getCookie(c, CLICK_COOKIE));
  if (c.req.method === "GET") {
    const fresh = clickIdFromUrl(c.req.url);
    if (fresh && fresh !== click) {
      click = fresh;
      setCookie(c, CLICK_COOKIE, fresh, { path: "/", maxAge: CLICK_DAYS * 86400, sameSite: "Lax", secure: isHttps(c), httpOnly: true });
    }
  }
  c.set("src", cur);
  c.set("clickId", click);
  await next();
};
