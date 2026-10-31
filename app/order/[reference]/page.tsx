import type { Metadata } from "next";
import PageBanner from "@/components/PageBanner";
import OrderStatusClient from "@/components/order/OrderStatusClient";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default async function OrderPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  return (
    <>
      <PageBanner title="Your Order" crumbs={[{ label: "Order status" }]} />
      <OrderStatusClient reference={decodeURIComponent(reference)} />
    </>
  );
}
