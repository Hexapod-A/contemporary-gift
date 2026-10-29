"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getSupabase, hasSupabase } from "@/lib/supabase";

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
  /** Remembers the email a visitor typed at checkout, so an unfinished cart can get one reminder. */
  rememberEmail: (email: string, name?: string) => void;
};

const Ctx = createContext<CartCtx | null>(null);
const CART_KEY = "cg-cart";
const WISH_KEY = "cg-wishlist";
const EMAIL_KEY = "cg-email";
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [contact, setContact] = useState<{ email: string; name?: string } | null>(null);
  const lastSaved = useRef<string>("");

  useEffect(() => {
    try {
      setLines(JSON.parse(localStorage.getItem(CART_KEY) || "[]"));
      setWishlist(JSON.parse(localStorage.getItem(WISH_KEY) || "[]"));
      setContact(JSON.parse(localStorage.getItem(EMAIL_KEY) || "null"));
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(CART_KEY, JSON.stringify(lines)); }, [lines, ready]);
  useEffect(() => { if (ready) localStorage.setItem(WISH_KEY, JSON.stringify(wishlist)); }, [wishlist, ready]);

  // Abandoned-cart follow-up: when we know who this is (signed in, or typed an email at
  // checkout), save the cart on the server. Only runs when Supabase is connected.
  useEffect(() => {
    if (!ready || !hasSupabase) return;
    const t = window.setTimeout(async () => {
      try {
        const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
        const accessToken = data.session?.access_token;
        if (!accessToken && !contact?.email) return;
        const payload = JSON.stringify({ email: contact?.email, name: contact?.name, accessToken, items: lines });
        const key = JSON.stringify([contact?.email, accessToken ? data.session?.user.id : null, lines]);
        if (key === lastSaved.current) return;
        lastSaved.current = key;
        await fetch("/api/cart/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true });
      } catch {}
    }, 1500);
    return () => window.clearTimeout(t);
  }, [lines, contact, ready]);

  // The reminder email links to /cart?restore=<token>: put those items back in the cart.
  useEffect(() => {
    if (!ready || !hasSupabase) return;
    const url = new URL(window.location.href);
    const token = url.searchParams.get("restore");
    if (!token) return;
    url.searchParams.delete("restore");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    fetch(`/api/cart/restore?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((res: { ok: boolean; items?: CartLine[] }) => {
        if (!res.ok || !res.items?.length) return;
        setLines((cur) => {
          const next = [...cur];
          for (const it of res.items!) {
            const i = next.findIndex((l) => l.id === it.id);
            if (i >= 0) next[i] = { ...next[i], qty: Math.max(next[i].qty, it.qty) };
            else next.push(it);
          }
          return next;
        });
        flash("Your cart has been restored");
      })
      .catch(() => {});
  }, [ready]);

  const rememberEmail = useCallback((email: string, name?: string) => {
    const e = email.trim().toLowerCase();
    if (!emailOk(e)) return;
    const c = { email: e, name: name?.trim() || undefined };
    setContact((cur) => (cur?.email === c.email && cur?.name === c.name ? cur : c));
    try { localStorage.setItem(EMAIL_KEY, JSON.stringify(c)); } catch {}
  }, []);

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
    lines, wishlist, toast, add, setQty, remove, clear, toggleWish, rememberEmail,
    count: lines.reduce((n, l) => n + l.qty, 0),
    subtotal: lines.reduce((n, l) => n + l.qty * l.price, 0),
  }), [lines, wishlist, toast, add, setQty, remove, clear, toggleWish, rememberEmail]);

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
