import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import WishlistClient from "@/components/shop/WishlistClient";
import { getProducts } from "@/lib/catalog";

// With Supabase connected, refresh product data every 5 minutes.
export const revalidate = 300;

export const metadata: Metadata = { title: "Wishlist" };

export default async function WishlistPage() {
  return (
    <>
      <PageBanner title="Wishlist" />
      <WishlistClient products={await getProducts()} />
    </>
  );
}
