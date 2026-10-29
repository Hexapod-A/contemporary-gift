"use client";

import type { Product } from "@/data/products";
import { useCart } from "./CartProvider";
import { HeartIcon } from "./Icons";
import { stockState } from "@/lib/stock";

export function AddToCartLink({ product }: { product: Product }) {
  const { add } = useCart();
  if (stockState(product.stock, product.lowStockThreshold).kind === "out") {
    return (
      <span aria-disabled="true" className="inline-flex items-center gap-1.5 border-b-2 border-line pb-0.5 text-[13px] font-bold uppercase tracking-wide text-muted">
        Out of stock
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => add({ id: product.id, slug: product.slug, name: product.name, price: product.price, image: product.image })}
      className="inline-flex items-center gap-1.5 border-b-2 border-ink pb-0.5 text-[13px] font-bold uppercase tracking-wide text-ink transition hover:border-pink hover:text-pink"
    >
      Add to cart <span aria-hidden>&rarr;</span>
    </button>
  );
}

export function WishButton({ id, className }: { id: number; className?: string }) {
  const { wishlist, toggleWish } = useCart();
  const on = wishlist.includes(id);
  return (
    <button
      type="button"
      aria-label={on ? "Remove from wishlist" : "Add to wishlist"}
      aria-pressed={on}
      onClick={() => toggleWish(id)}
      className={`grid h-9 w-9 place-items-center rounded-full bg-white shadow-card transition hover:bg-pink hover:text-white ${on ? "text-pink" : "text-ink"} ${className ?? ""}`}
    >
      <HeartIcon className={`h-4 w-4 ${on ? "fill-current" : ""}`} />
    </button>
  );
}
