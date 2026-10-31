// Shapes the admin screens work with. The same shapes come from the API (Supabase) and from the
// demo store in the browser. Money is whole kobo.
import type { Role } from "./roles";

export type AProduct = {
  id: number; slug: string; name: string; category: string; priceKobo: number; oldPriceKobo: number | null;
  image: string; rating: number; description: string; tags: string[]; stock: number; lowStockThreshold: number;
  active: boolean; createdAt?: string | null;
};
export type ACategory = { id: number; slug: string; name: string };
export type AOrderItem = { name: string; qty: number; unitPriceKobo: number };
export type AOrder = {
  id: number; reference: string; orderNumber: string; email: string; customerName: string; phone: string; address: string;
  amountKobo: number; status: string; createdAt: string; paidAt: string | null; userId: string | null; items: AOrderItem[];
  /** Missing on orders saved before the delivery migration. */
  delivery?: ADelivery | null;
};
export type ADelivery = {
  provider: string; status: string | null; feeKobo: number | null; costKobo: number | null; feeId: string | null;
  deliveryId: string | null; reference: string | null; trackingUrl: string | null; error: string | null;
  note: string | null; lat: number | null; lng: number | null; updatedAt: string | null;
  events: { status: string; at: string; source?: string }[];
};
export type ACustomer = {
  id: string; email: string; fullName: string; phone: string; role: Role; disabled: boolean; createdAt: string;
  orderCount: number; totalKobo: number;
};
export type ACartLine = { name: string; qty: number; priceKobo: number };
export type ACart = {
  id: string; email: string; customerName: string; lines: ACartLine[]; totalKobo: number;
  updatedAt: string; remindedAt: string | null; recoveredAt: string | null;
};
export type AFaq = { q: string; a: string };
export type AMe = { email: string; role: Role; demo: boolean };

/** Tags the shop uses for the homepage sections. */
export const PRODUCT_FLAGS: { tag: string; label: string }[] = [
  { tag: "featured", label: "Featured" },
  { tag: "bestseller", label: "Best seller" },
  { tag: "toprated", label: "Top rated" },
  { tag: "new", label: "New" },
  { tag: "special", label: "Special" },
];

export const slugify = (s: string) =>
  s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
