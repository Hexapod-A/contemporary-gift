"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Category, Product } from "@/data/products";
import { naira } from "@/lib/format";
import ProductCard from "../ProductCard";
import { CloseIcon, FilterIcon } from "../Icons";

const sorts = [
  { key: "default", label: "Default sorting" },
  { key: "popular", label: "Sort by rating" },
  { key: "newest", label: "Sort by latest" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
];

export default function ShopClient({ products, categories }: { products: Product[]; categories: Category[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const maxPrice = Math.max(...products.map((p) => p.price));
  const [category, setCategory] = useState(params.get("category") ?? "all");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [max, setMax] = useState(maxPrice);
  const [sort, setSort] = useState("default");
  const [panel, setPanel] = useState(false);

  useEffect(() => { setCategory(params.get("category") ?? "all"); setQ(params.get("q") ?? ""); }, [params]);

  const list = useMemo(() => {
    const term = q.toLowerCase();
    let out = products.filter((p) =>
      (category === "all" || p.category === category) &&
      p.price <= max &&
      (!term || (p.name ?? "").toLowerCase().includes(term) || (p.description ?? "").toLowerCase().includes(term) || (p.category ?? "").includes(term)),
    );
    if (sort === "price-asc") out = [...out].sort((a, b) => a.price - b.price);
    if (sort === "price-desc") out = [...out].sort((a, b) => b.price - a.price);
    if (sort === "popular") out = [...out].sort((a, b) => b.rating - a.rating);
    if (sort === "newest") out = [...out].sort((a, b) => b.id - a.id);
    return out;
  }, [products, category, max, q, sort]);

  const pick = (slug: string) => {
    setCategory(slug);
    setPanel(false);
    const sp = new URLSearchParams();
    if (slug !== "all") sp.set("category", slug);
    if (q) sp.set("q", q);
    router.replace(`/shop${sp.toString() ? `?${sp}` : ""}`, { scroll: false });
  };
  const count = (slug: string) => (slug === "all" ? products.length : products.filter((p) => p.category === slug).length);

  const filters = (
    <div className="space-y-8">
      <div>
        <h2 className="border-b border-line pb-3 text-lg font-bold text-forest">Product Categories</h2>
        <ul className="mt-3 space-y-1">
          {[{ slug: "all", name: "All Products" }, ...categories].map((c) => (
            <li key={c.slug}>
              <button type="button" onClick={() => pick(c.slug)} className={`flex w-full items-center justify-between py-1.5 text-left text-sm transition hover:text-pink ${category === c.slug ? "font-bold text-pink" : "text-ink"}`}>
                {c.name}<span className="rounded-full bg-cream px-2 text-xs text-muted">{count(c.slug)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h2 className="border-b border-line pb-3 text-lg font-bold text-forest">Filter by Price</h2>
        <label htmlFor="price" className="mt-4 block text-sm text-muted">Up to <span className="font-bold text-ink">{naira(max)}</span></label>
        <input id="price" type="range" min={0} max={maxPrice} step={100} value={max} onChange={(e) => setMax(Number(e.target.value))} className="mt-3 w-full accent-pink" />
        <div className="mt-1 flex justify-between text-xs text-muted"><span>{naira(0)}</span><span>{naira(maxPrice)}</span></div>
      </div>
      <div className="rounded-2xl bg-pink-cream p-6 text-center">
        <p className="font-script text-2xl text-pink">From the UK and US</p>
        <p className="mt-1 text-sm text-ink">Groceries, skincare and household essentials.</p>
      </div>
    </div>
  );

  return (
    <section className="mx-auto max-w-site px-4 py-10 lg:py-16">
      <div className="grid gap-10 lg:grid-cols-[270px_1fr]">
        <aside className="hidden lg:block" aria-label="Filters">{filters}</aside>
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <button type="button" onClick={() => setPanel(true)} className="inline-flex items-center gap-2 rounded-full bg-lime px-5 py-2.5 text-sm font-bold text-ink lg:hidden"><FilterIcon /> Filter</button>
            <p className="text-sm text-muted">Showing {list.length} of {products.length} products{q ? <> for &ldquo;<span className="text-ink">{q}</span>&rdquo;</> : null}</p>
            <label className="sr-only" htmlFor="sort">Sort products</label>
            <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-full border border-line bg-white px-4 py-2.5 text-sm outline-none focus:border-pink">
              {sorts.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
          {list.length ? (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
              {list.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          ) : (
            <div className="py-20 text-center">
              <p className="text-lg font-semibold text-forest">No products match those filters.</p>
              <button type="button" onClick={() => { setQ(""); setMax(maxPrice); pick("all"); }} className="btn-pink mt-5">Clear filters</button>
            </div>
          )}
        </div>
      </div>

      <div className={`fixed inset-0 z-50 bg-black/50 transition lg:hidden ${panel ? "visible opacity-100" : "invisible opacity-0"}`} onClick={() => setPanel(false)} />
      <aside aria-label="Filters" className={`fixed inset-y-0 left-0 z-50 w-[85%] max-w-[340px] overflow-y-auto bg-white p-6 shadow-xl transition-transform duration-300 lg:hidden ${panel ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="mb-6 flex items-center justify-between"><p className="text-xl font-bold text-forest">Filter</p><button type="button" aria-label="Close filters" onClick={() => setPanel(false)}><CloseIcon /></button></div>
        {filters}
      </aside>
    </section>
  );
}
