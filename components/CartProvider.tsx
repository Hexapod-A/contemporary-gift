"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type CartLine = { id: number; slug: string; name: string; price: number; image: string; qty: number };

type CartCtx = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  add: (item: Omit<CartLine, "qty">, qty?: number) => void;
  setQty: (id: number, qty: number) => void;
  remove: (id: number) => void;
  clear: () => void;
  wishlist: number[];
  toggleWish: (id: number) => void;
  toast: string | null;
};

const Ctx = createContext<CartCtx | null>(null);
const CART_KEY = "cg-cart";
const WISH_KEY = "cg-wishlist";

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      setLines(JSON.parse(localStorage.getItem(CART_KEY) || "[]"));
      setWishlist(JSON.parse(localStorage.getItem(WISH_KEY) || "[]"));
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(CART_KEY, JSON.stringify(lines)); }, [lines, ready]);
  useEffect(() => { if (ready) localStorage.setItem(WISH_KEY, JSON.stringify(wishlist)); }, [wishlist, ready]);

  const flash = (msg: string) => { setToast(msg); window.setTimeout(() => setToast(null), 2200); };

  const add = useCallback((item: Omit<CartLine, "qty">, qty = 1) => {
    setLines((cur) => {
      const found = cur.find((l) => l.id === item.id);
      if (found) return cur.map((l) => (l.id === item.id ? { ...l, qty: l.qty + qty } : l));
      return [...cur, { ...item, qty }];
    });
    flash(`${item.name} added to cart`);
  }, []);
  const setQty = useCallback((id: number, qty: number) => setLines((cur) => cur.map((l) => (l.id === id ? { ...l, qty: Math.max(1, qty) } : l))), []);
  const remove = useCallback((id: number) => setLines((cur) => cur.filter((l) => l.id !== id)), []);
  const clear = useCallback(() => setLines([]), []);
  const toggleWish = useCallback((id: number) => setWishlist((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])), []);

  const value = useMemo(() => ({
    lines, wishlist, toast, add, setQty, remove, clear, toggleWish,
    count: lines.reduce((n, l) => n + l.qty, 0),
    subtotal: lines.reduce((n, l) => n + l.qty * l.price, 0),
  }), [lines, wishlist, toast, add, setQty, remove, clear, toggleWish]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <div aria-live="polite" className={`pointer-events-none fixed left-1/2 top-4 z-[70] -translate-x-1/2 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all duration-300 ${toast ? "opacity-100" : "-translate-y-4 opacity-0"}`}>
        {toast}
      </div>
    </Ctx.Provider>
  );
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
}
