// Who may open the admin panel and what each role may change.
// customer: no access. staff: products, categories, orders, carts, content. admin: everything,
// including users and store settings.

export const ROLES = ["customer", "staff", "admin"] as const;
export type Role = (typeof ROLES)[number];

export type AdminArea = "dashboard" | "products" | "categories" | "orders" | "carts" | "content" | "customers" | "settings";

const ADMIN_ONLY: AdminArea[] = ["customers", "settings"];

export type ProfileLike = { role?: string | null; disabled?: boolean | null } | null | undefined;

export const isRole = (r: unknown): r is Role => typeof r === "string" && (ROLES as readonly string[]).includes(r);

/** True for an enabled admin or staff profile. */
export function canOpenAdmin(p: ProfileLike): boolean {
  if (!p || p.disabled) return false;
  return p.role === "admin" || p.role === "staff";
}

/** True when this profile may use this part of the admin panel. */
export function canUseArea(p: ProfileLike, area: AdminArea): boolean {
  if (!canOpenAdmin(p)) return false;
  if (ADMIN_ONLY.includes(area)) return p!.role === "admin";
  return true;
}

export const ORDER_STATUSES = ["pending", "paid", "processing", "shipped", "delivered", "cancelled", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const isOrderStatus = (s: unknown): s is OrderStatus => typeof s === "string" && (ORDER_STATUSES as readonly string[]).includes(s);
/** Statuses that count as money in for the sales totals. */
export const PAID_STATUSES = ["paid", "processing", "shipped", "delivered"];
