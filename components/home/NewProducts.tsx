"use client";

import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/data/products";
import ProductCard from "../ProductCard";

const tabs = [
  { key: "all", label: "All" },
  { key: "featured", label: "Featured" },
  { key: "bestseller", label: "Best Seller" },
  { key: "toprated", label: "Top Rated" },
];

// "Latest Arrivals / New Products" with the All / Featured / Best Seller / Top Rated tabs.
export default function NewProducts({ products }: { products: Product[] }) {
  const [tab, setTab] = useState("all");
  const list = (tab === "all" ? products.filter((p) => p.tags.includes("new")) : products.filter((p) => p.tags.includes(tab))).slice(0, 8);
  return (
    <section aria-labelledby="new-title" className="mx-auto max-w-site px-4 pt-16 text-center lg:pt-24">
      <p className="section-sub">Latest Arrivals</p>
      <h2 id="new-title" className="section-title">New Products</h2>
      <div className="no-scrollbar -mx-4 mt-6 overflow-x-auto px-4">
      <div role="tablist" aria-label="Filter products" className="mx-auto flex w-max gap-0.5 min-[360px]:gap-1 sm:gap-2">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}
            className={`whitespace-nowrap rounded-md px-2 py-2.5 text-[12px] font-bold transition min-[360px]:px-3 min-[360px]:text-[13px] sm:px-6 sm:text-[14px] ${tab === t.key ? "bg-[#1f1d3d] text-white" : "text-ink hover:text-pink"}`}>
            {t.label}
          </button>
        ))}
      </div>
      </div>
      <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {list.map((p) => <ProductCard key={p.id} product={p} />)}
      </div>
      <div className="mt-4">
        <Link href="/shop" className="link-cta">View All Products <span aria-hidden>&rarr;</span></Link>
      </div>
    </section>
  );
}
