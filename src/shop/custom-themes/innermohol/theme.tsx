/**
 * ইনারমহল — হোম পেজ: সব চালু পণ্য সাজানো, অর্ডার ফর্ম নেই (মোঃ)। বাকি সব ভিউ ../guddi থেকে।
 * পণ্যে চাপলে তার নিজের ল্যান্ডিং /p/slug-এ যায়, অর্ডার সেখানেই। নতুন পণ্য প্যানেলে যোগ করলে নিজে আসে;
 * দুই বা বেশি ক্যাটাগরিতে পণ্য থাকলে ক্যাটাগরি ধরে ভাগ হয়। চেহারা: public/custom-themes/guddi/style.css (im-*)।
 */
import { bn, discountPercent, taka } from "../../lib/format";
import { waHref } from "../../views/pro";
import guddi, { Ico, own, pic, pieces, tel } from "../guddi/theme";
import type { Product } from "../../lib/products";
import type { CustomThemeViews, HomeProps } from "../types";

const T = {
  title: "আসল ইন্ডিয়ান ব্রা, ঘরে বসেই",
  lead: "আমরা নিজেরা সরাসরি ভারত থেকে আনি। সাইজ বেছে অর্ডার করুন, হাতে পেয়ে টাকা দিন।",
  cta: "পণ্য দেখুন",
  products: "আমাদের পণ্য",
  other: "আরও পণ্য",
  order: "অর্ডার করুন",
  empty: "নতুন পণ্য শীঘ্রই আসছে।",
  whyTitle: "ইনারমহল থেকে কেন নেবেন",
  why: [
    ["india", "সরাসরি ভারত থেকে", "আমরা নিজেরা আনি।"],
    ["size", "সাইজ মিলিয়ে পাঠাই", "পাঠানোর আগে কল করি।"],
    ["swap", "না মিললে বদল", "কল করলেই ব্যবস্থা।"],
    ["lock", "গোপন প্যাকেট", "গায়ে পণ্যের নাম থাকে না।"],
  ] as [string, string, string][],
  helpTitle: "কোন সাইজ লাগবে বুঝতে পারছেন না?",
  helpText: "কল বা মেসেজ করুন, সাইজ বুঝতে সাহায্য করব।",
};

/** থিমের কম্বো ছবির হালকা রূপ; প্যানেলের ছবি যেমন আছে */
const Img = ({ p, first }: { p: Product; first?: boolean }) => (
  <img src={pic(p.image)} srcset={p.image ? undefined : `${own("combo-720.webp")} 720w, ${own("combo.webp")} 1000w`} sizes={p.image ? undefined : "(min-width: 860px) 360px, 48vw"}
    alt="" width="600" height="600" loading={first ? undefined : "lazy"} />
);

const Item = ({ p, wide, first }: { p: Product; wide?: boolean; first?: boolean }) => {
  const off = discountPercent(p.price, p.compare_price);
  const n = pieces(p.name);
  return (
    <a href={`/p/${p.slug}`} class={`im-item${wide ? " im-wide" : ""}`}>
      <span class="im-pic"><Img p={p} first={first} />{off > 0 && <em>{bn(off)}% ছাড়</em>}</span>
      <span class="im-info">
        <b>{p.name}</b>
        <span class="im-price"><strong>{taka(p.price)}</strong>{off > 0 && <del>{taka(p.compare_price!)}</del>}</span>
        {n > 1 && <small>{bn(n)} পিস একসাথে</small>}
        <span class="im-go">{T.order}</span>
      </span>
    </a>
  );
};

/** জোড়ায় জোড়ায় বসে; বিজোড় হলে প্রথমটা পুরো চওড়া, যাতে ফাঁকা ঘর না থাকে */
const Grid = ({ items, first }: { items: Product[]; first?: boolean }) => (
  <div class={`im-grid${items.length === 1 ? " im-one" : ""}`}>{items.map((p, i) => <Item p={p} wide={i === 0 && items.length % 2 === 1} first={first && i === 0} />)}</div>
);

const Home = ({ s, sections, all = [] }: HomeProps) => {
  const shown = all.filter((p) => p.show_on_home !== 0);
  const groups = sections.length > 1 ? sections : [];
  const grouped = new Set(groups.flatMap((g) => g.products.map((p) => p.id)));
  const rest = shown.filter((p) => !grouped.has(p.id));
  const wa = waHref(s);
  return (
    <div class="gd im">
      <section class="im-hero">
        <div class="gd-wrap">
          <div>
            <h1>{T.title}</h1>
            <p>{T.lead}</p>
            <a href="#products" class="im-cta">{T.cta}</a>
          </div>
          <div class="im-arch"><img src={own("maroon-f.webp")} alt="" width="720" height="720" fetchpriority="high" /></div>
        </div>
      </section>

      <section id="products" class="im-list">
        <div class="gd-wrap">
          {groups.length > 1 && <nav class="im-cats" aria-label="ক্যাটাগরি">{groups.map((g) => <a href={`#cat-${g.category.id}`}>{g.category.name}</a>)}</nav>}
          {shown.length === 0 && <p class="gd-sub">{T.empty}</p>}
          {groups.map((g, i) => <div id={`cat-${g.category.id}`} class="im-group"><h2>{g.category.name}</h2><Grid items={g.products} first={i === 0} /></div>)}
          {rest.length > 0 && <div class="im-group"><h2>{groups.length ? T.other : T.products}</h2><Grid items={rest} first={!groups.length} /></div>}
        </div>
      </section>

      <section class="gd-sec gd-tint">
        <div class="gd-wrap">
          <h2>{T.whyTitle}</h2>
          <div class="gd-why">{T.why.map(([i, t, d]) => <div><Ico n={i} /><h3>{t}</h3><p>{d}</p></div>)}</div>
        </div>
      </section>

      {(tel(s) || wa) && (
        <section class="im-help">
          <div class="gd-wrap">
            <h2>{T.helpTitle}</h2>
            <p>{T.helpText}</p>
            <div>
              {tel(s) && <a href={`tel:${tel(s)}`} class="gd-btn">কল করুন</a>}
              {wa && <a href={wa} target="_blank" rel="noopener" class="gd-btn gd-ghost">WhatsApp</a>}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

const views: CustomThemeViews = { ...guddi, Home };
export default views;
