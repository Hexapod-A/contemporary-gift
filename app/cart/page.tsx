import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import CartClient from "@/components/cart/CartClient";

export const metadata: Metadata = { title: "Cart" };

export default function CartPage() {
  return (
    <>
      <PageBanner title="Shopping Cart" crumbs={[{ label: "Cart" }]} />
      <CartClient />
    </>
  );
}
