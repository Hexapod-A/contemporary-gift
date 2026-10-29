// Checks the source and the static build in /out (run `npm run build:static` first).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const out = join(root, "out");
const read = (p) => readFileSync(join(root, p), "utf8");

function walk(dir, acc = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    statSync(p).isDirectory() ? walk(p, acc) : acc.push(p);
  }
  return acc;
}

test("every page was exported", () => {
  for (const page of ["index.html", "shop/index.html", "cart/index.html", "contact/index.html", "about/index.html", "account/index.html", "wishlist/index.html", "faq/index.html", "product/ribena-blackcurrant-1-5l/index.html"]) {
    assert.ok(existsSync(join(out, page)), `missing ${page}`);
  }
});

test("homepage has the brand, title, viewport and the old site's sections in order", () => {
  const html = readFileSync(join(out, "index.html"), "utf8");
  assert.match(html, /<title>Contemporary Gift/);
  assert.match(html, /name="viewport" content="width=device-width, initial-scale=1"/);
  const order = ["Contemporary Gifts", "Groceries, Skincare, And Household Essentials From The UK And US.", "Shop now", "PREMIUM QUALITY", "Latest Arrivals", "New Products", "Our Offer", "Special Products", "Best Seller</h3>", "Top Rated</h3>", "Get Everything You Need", "Shop With Up To 50% Off", "Store Location", "info@contemporarygifts.ng", "All Right Reserved"];
  let last = -1;
  for (const s of order) {
    const i = html.indexOf(s);
    assert.ok(i > last, `"${s}" missing or out of order`);
    last = i;
  }
  assert.match(html, /\/images\/logo\.png/);
});

test("product data is complete and every image exists", () => {
  const src = read("data/products.ts");
  const images = [...src.matchAll(/image: "([^"]+)"/g)].map((m) => m[1]);
  assert.ok(images.length >= 7, "expected the 7 products from the old homepage");
  for (const name of ["Ribena Blackcurrant 1.5L", "Samyang Original Buldak Spicy Ramen Hot Chicken Flavor Cup 70G", "Nongshim Shin Ramyun Cup 68G", "Walkers Seriously Salt & Vinegar 25G", "Walkers Supreme Prawn Cocktail 25G", "Walkers Glorious Cheese & Onion 25G", "Maryland Minis Choc Chip 19.8G"]) assert.ok(src.includes(name), `missing product ${name}`);
  for (const img of images) assert.ok(existsSync(join(root, "public", img)), `missing image ${img}`);
  assert.match(src, /price: \d+/);
});

test("all local assets referenced by the built HTML exist", () => {
  const htmlFiles = walk(out).filter((f) => f.endsWith(".html"));
  for (const f of htmlFiles) {
    const html = readFileSync(f, "utf8");
    for (const m of html.matchAll(/(?:src|href)="(\/[^"#?]+)"/g)) {
      const ref = decodeURIComponent(m[1]);
      if (ref.startsWith("//")) continue;
      const target = join(out, ref);
      const ok = existsSync(target) || existsSync(join(target, "index.html")) || existsSync(target + ".html");
      assert.ok(ok, `${f.replace(out, "")} references missing ${ref}`);
    }
  }
});

test("no placeholder or lorem text, and no secret keys in the build", () => {
  for (const f of walk(out).filter((f) => /\.(html|js)$/.test(f))) {
    const t = readFileSync(f, "utf8");
    assert.doesNotMatch(t, /lorem ipsum/i, f);
    assert.doesNotMatch(t, /\bPLACEHOLDER\b/, f);
    assert.doesNotMatch(t, /sk_(test|live)_[A-Za-z0-9]{10,}/, f);
  }
});

test("prices are shown in Naira with kobo, as on the old site", () => {
  const html = readFileSync(join(out, "index.html"), "utf8");
  for (const p of ["\u20a68,000.00", "\u20a62,916.67", "\u20a62,833.33", "\u20a6916.67", "\u20a6658.33"]) assert.ok(html.includes(p), `missing price ${p}`);
});

test("no gift-shop leftovers in the build", () => {
  for (const f of walk(out).filter((f) => f.endsWith(".html"))) {
    const t = readFileSync(f, "utf8").replace(/contemporary ?gifts?/gi, "");
    assert.doesNotMatch(t, /\b(gift|hamper|teddy|perfume|bouquet)/i, f);
  }
});

test("Supabase schema and seed cover the required tables", () => {
  const schema = read("supabase/schema.sql");
  for (const t of ["categories", "products", "orders", "order_items"]) assert.match(schema, new RegExp(`create table if not exists public\\.${t}`));
  assert.match(read("supabase/seed.sql"), /insert into public\.products/);
  assert.match(read(".env.example"), /PAYSTACK_SECRET_KEY=\n/);
});
