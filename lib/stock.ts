// Stock rules shared by the product cards, the product page and the order route.
// A product is "low" when it has stock left but no more than its threshold (default 5).

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export type StockState = { kind: "out" } | { kind: "low"; left: number } | { kind: "ok" };

export function stockState(stock: number | null | undefined, threshold: number | null | undefined = DEFAULT_LOW_STOCK_THRESHOLD): StockState {
  const s = Math.max(0, Math.floor(Number(stock ?? 0)));
  const t = threshold == null ? DEFAULT_LOW_STOCK_THRESHOLD : Math.max(0, Math.floor(threshold));
  if (s <= 0) return { kind: "out" };
  if (s <= t) return { kind: "low", left: s };
  return { kind: "ok" };
}

/** Short label for cards and the product page, or null when there is plenty. */
export function stockLabel(stock: number | null | undefined, threshold?: number | null): string | null {
  const st = stockState(stock, threshold);
  if (st.kind === "out") return "Out of stock";
  if (st.kind === "low") return `Only ${st.left} left`;
  return null;
}

export type StockItem = { id: number; name: string; stock: number; threshold?: number | null };
export type StockChange = { id: number; name: string; before: number; after: number; threshold: number; alert: null | "low" | "out" };

/** Never below zero. */
export const decrement = (stock: number, qty: number) => Math.max(0, Math.floor(stock) - Math.max(0, Math.floor(qty)));

/**
 * Which alert (if any) a stock change should raise: "out" when it reaches zero,
 * "low" when it drops to or below the threshold for the first time. No alert if it was already there.
 */
export function crossing(before: number, after: number, threshold: number = DEFAULT_LOW_STOCK_THRESHOLD): null | "low" | "out" {
  if (after >= before) return null;
  if (after <= 0) return before > 0 ? "out" : null;
  if (before > threshold && after <= threshold) return "low";
  return null;
}

/** Applies a paid order to the current stock levels. Quantities for the same product are combined. */
export function applyOrder(items: StockItem[], lines: { id: number; qty: number }[]): StockChange[] {
  const qtyById = new Map<number, number>();
  for (const l of lines) qtyById.set(l.id, (qtyById.get(l.id) ?? 0) + Math.max(0, Math.floor(l.qty)));
  const out: StockChange[] = [];
  for (const [id, qty] of qtyById) {
    const it = items.find((x) => x.id === id);
    if (!it) continue;
    const threshold = it.threshold ?? DEFAULT_LOW_STOCK_THRESHOLD;
    const before = Math.max(0, Math.floor(it.stock));
    const after = decrement(before, qty);
    out.push({ id, name: it.name, before, after, threshold, alert: crossing(before, after, threshold) });
  }
  return out;
}
