import { PAID_STATUSES } from "./roles";
import type { ACart, ACustomer, AOrder, AProduct } from "./types";

export type Dashboard = {
  todayKobo: number; todayOrders: number; weekKobo: number; weekOrders: number; newCustomers: number;
  abandonedCarts: number; lowStock: AProduct[]; recentOrders: AOrder[]; pendingOrders: number;
};

/** Start of "today" in Lagos time (UTC+1, no daylight saving). */
export function lagosDayStart(now = Date.now()): number {
  const offset = 60 * 60 * 1000;
  const local = now + offset;
  return local - (local % 86_400_000) - offset;
}

/** A saved cart counts as abandoned when it is not paid and untouched for an hour or more. */
export const isAbandoned = (c: Pick<ACart, "recoveredAt" | "updatedAt" | "lines">, now = Date.now()) =>
  !c.recoveredAt && c.lines.length > 0 && now - new Date(c.updatedAt).getTime() >= 3_600_000;

export const isLowStock = (p: Pick<AProduct, "stock" | "lowStockThreshold" | "active">) => p.active && p.stock <= p.lowStockThreshold;

export function computeDashboard(products: AProduct[], orders: AOrder[], customers: Pick<ACustomer, "createdAt">[], carts: ACart[], now = Date.now()): Dashboard {
  const today = lagosDayStart(now);
  const week = today - 6 * 86_400_000;
  const paid = orders.filter((o) => PAID_STATUSES.includes(o.status));
  const at = (o: AOrder) => new Date(o.paidAt || o.createdAt).getTime();
  const todays = paid.filter((o) => at(o) >= today);
  const weeks = paid.filter((o) => at(o) >= week);
  return {
    todayKobo: todays.reduce((n, o) => n + o.amountKobo, 0),
    todayOrders: todays.length,
    weekKobo: weeks.reduce((n, o) => n + o.amountKobo, 0),
    weekOrders: weeks.length,
    newCustomers: customers.filter((c) => new Date(c.createdAt).getTime() >= week).length,
    abandonedCarts: carts.filter((c) => isAbandoned(c, now)).length,
    lowStock: products.filter(isLowStock).sort((a, b) => a.stock - b.stock),
    recentOrders: [...orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6),
    pendingOrders: orders.filter((o) => o.status === "paid" || o.status === "pending" || o.status === "processing").length,
  };
}
