// Saved carts for the abandoned-cart reminder.
export type SavedLine = { id: number; slug: string; name: string; price: number; image: string; qty: number };

/** Keeps only well-formed cart lines (max 50) so nothing odd is stored. */
export function cleanLines(input: unknown): SavedLine[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((l) => l && typeof l === "object")
    .map((l: any) => ({ id: Number(l.id), slug: String(l.slug ?? ""), name: String(l.name ?? "").slice(0, 200), price: Number(l.price), image: String(l.image ?? ""), qty: Math.min(999, Math.max(1, Math.floor(Number(l.qty) || 1))) }))
    .filter((l) => Number.isFinite(l.id) && l.id > 0 && Number.isFinite(l.price) && l.price >= 0 && l.name)
    .slice(0, 50);
}

export const validEmail = (e: unknown): e is string => typeof e === "string" && e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** True when a cart is due its single reminder: not reminded, not recovered, has items, last updated 1-25 h ago. */
export function isDue(
  cart: { items: unknown; updated_at: string; reminded_at: string | null; recovered_at: string | null },
  now = Date.now(),
  minHours = Number(process.env.ABANDONED_CART_MIN_HOURS || 1),
  maxHours = Number(process.env.ABANDONED_CART_MAX_HOURS || 25),
) {
  if (cart.reminded_at || cart.recovered_at) return false;
  if (!cleanLines(cart.items).length) return false;
  const age = (now - new Date(cart.updated_at).getTime()) / 3_600_000;
  return age >= minHours && age <= maxHours;
}
