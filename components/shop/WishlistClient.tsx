"use client";

import Link from "next/link";
import type { Product } from "@/data/products";
import ProductCard from "../ProductCard";
import { useCart } from "../CartProvider";

export default function WishlistClient({ products }: { products: Product[] }) {
  const { wishlist } = useCart();
  const list = products.filter((p) => wishlist.includes(p.id));
  return (
    <section className="mx-auto max-w-site px-4 py-12 lg:py-16">
      {list.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">{list.map((p) => <ProductCard key={p.id} product={p} />)}</div>
      ) : (
        <div className="py-10 text-center">
          <p className="text-xl font-bold text-forest">Your wishlist is empty.</p>
          <p className="mt-2 text-muted">Tap the heart on any product to save it here.</p>
          <Link href="/shop" className="btn-pink mt-8">Browse products</Link>
        </div>
      )}
    </section>
  );
}
