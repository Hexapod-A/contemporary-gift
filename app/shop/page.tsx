import { Suspense } from "react";
import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import ShopClient from "@/components/shop/ShopClient";
import ProductCard from "@/components/ProductCard";
import { getCategories, getProducts } from "@/lib/catalog";

// With Supabase connected, refresh product data every 5 minutes.
export const revalidate = 300;

export const metadata: Metadata = { title: "Shop" };

export default async function ShopPage() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  return (
    <>
      <PageBanner title="Shop" />
      {/* The fallback is the full product grid, so the page has content before the filters load. */}
      <Suspense
        fallback={
          <section className="mx-auto max-w-site px-4 py-10 lg:py-16">
            <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
              {products.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          </section>
        }
      >
        <ShopClient products={products} categories={categories} />
      </Suspense>
    </>
  );
}
