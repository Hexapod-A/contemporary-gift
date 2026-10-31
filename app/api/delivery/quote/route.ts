import { NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";
import { toKobo } from "@/lib/format";
import { quoteDelivery } from "@/lib/delivery";

export const dynamic = "force-dynamic";

// POST { items: [{ id, qty }], address, lat?, lng? }
// -> { ok, provider: "chowdeck" | "flat", fee, free, estimate, notice, token, expiresAt }
// The subtotal is worked out from our own prices. The token is signed; checkout sends it back with the
// payment and the server only trusts the fee inside it.
export async function POST(req: Request) {
  let b: { items?: { id: number; qty: number }[]; address?: string; lat?: number | null; lng?: number | null } | null = null;
  try { b = await req.json(); } catch { /* handled below */ }
  const address = String(b?.address ?? "").trim();
  if (!b || !Array.isArray(b.items) || !b.items.length) return NextResponse.json({ ok: false, error: "Your cart is empty." }, { status: 400 });
  if (address.length < 6) return NextResponse.json({ ok: false, error: "Enter your full delivery address to see the delivery fee." }, { status: 400 });
  if (address.length > 400) return NextResponse.json({ ok: false, error: "That address is too long." }, { status: 400 });

  const catalog = await getProducts();
  let subtotal = 0;
  for (const i of b.items) {
    const p = catalog.find((x) => x.id === Number(i.id));
    if (!p) return NextResponse.json({ ok: false, error: "An item in your cart is no longer available. Please refresh the page." }, { status: 409 });
    subtotal += p.price * Math.max(1, Math.floor(Number(i.qty) || 1));
  }
  const lat = b.lat == null ? null : Number(b.lat), lng = b.lng == null ? null : Number(b.lng);
  const ok = (v: number | null, lim: number) => v !== null && Number.isFinite(v) && Math.abs(v) <= lim;
  const coords = ok(lat, 90) && ok(lng, 180) ? { lat, lng } : { lat: null, lng: null };

  const q = await quoteDelivery({ subtotalKobo: toKobo(subtotal), address, ...coords });
  return NextResponse.json({ ...q, subtotal });
}
