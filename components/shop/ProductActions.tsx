"use client";

import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/data/products";
import { useCart } from "../CartProvider";
import { WishButton } from "../AddToCart";
import { stockState } from "@/lib/stock";

export default function ProductActions({ product }: { product: Product }) {
  const [qty, setQty] = useState(1);
  const { add } = useCart();
  const item = { id: product.id, slug: product.slug, name: product.name, price: product.price, image: product.image };
  const st = stockState(product.stock, product.lowStockThreshold);
  const max = st.kind === "out" ? 0 : Math.max(1, Math.floor(product.stock));
  if (st.kind === "out") {
    return (
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" disabled className="btn-pink h-12 cursor-not-allowed px-8 opacity-50">Out of stock</button>
        <WishButton id={product.id} className="h-12 w-12 border border-line shadow-none" />
      </div>
    );
  }
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <div className="flex h-12 items-center rounded-full border border-line">
        <button type="button" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-full w-11 text-lg">&minus;</button>
        <span className="w-8 text-center font-semibold" aria-live="polite">{qty}</span>
        <button type="button" aria-label="Increase quantity" onClick={() => setQty((q) => Math.min(max, q + 1))} className="h-full w-11 text-lg">+</button>
      </div>
      <button type="button" onClick={() => add(item, qty)} className="btn-pink h-12 px-8">Add to cart</button>
      <Link href="/cart" onClick={() => add(item, qty)} className="btn-forest h-12 px-8">Buy now</Link>
      <WishButton id={product.id} className="h-12 w-12 border border-line shadow-none" />
    </div>
  );
}
