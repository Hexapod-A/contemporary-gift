"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { naira, toKobo } from "@/lib/format";
import { deliveryFor } from "@/lib/pricing";
import { useSite } from "@/lib/site-context";
import { getSupabase } from "@/lib/supabase";
import { useCart } from "../CartProvider";
import { TrashIcon } from "../Icons";

declare global {
  interface Window { PaystackPop?: new () => { newTransaction: (o: Record<string, unknown>) => void } }
}

const PAYSTACK_KEY = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

function loadPaystack(): Promise<void> {
  if (window.PaystackPop) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://js.paystack.co/v2/inline.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Paystack"));
    document.body.appendChild(s);
  });
}

type Quote = {
  ok: boolean; error?: string;
  provider?: "chowdeck" | "flat"; fee?: number; free?: boolean; estimate?: boolean; notice?: string | null;
  token?: string; expiresAt?: string;
};
type QuoteState = { kind: "none" | "loading" | "ready" | "error"; q?: Quote; key?: string; msg?: string };
type Coords = { lat: number; lng: number } | null;
type Done = { msg: string; reference: string; orderNumber?: string; trackingUrl?: string | null; deliveryStatus?: string };

const quoteKey = (address: string, subtotal: number, c: Coords) => `${address.trim().toLowerCase().replace(/\s+/g, " ")}|${subtotal}|${c ? `${c.lat.toFixed(5)},${c.lng.toFixed(5)}` : ""}`;

export default function CartClient() {
  const site = useSite();
  const { lines, setQty, remove, subtotal, clear, rememberEmail } = useCart();
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "ok" | "error"; msg?: string }>({ kind: "idle" });
  const [done, setDone] = useState<Done | null>(null);
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<Coords>(null);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuoteState>({ kind: "none" });
  const seq = useRef(0);

  const flatFee = deliveryFor(subtotal, site);
  const live = quote.kind === "ready" && quote.q?.ok && quote.key === quoteKey(address, subtotal, coords) ? quote.q : null;
  const delivery = live ? live.fee ?? flatFee : flatFee;
  const total = subtotal + delivery;
  const isEstimate = !live || !!live.estimate;

  const getQuote = useCallback(async (addr: string, c: Coords): Promise<Quote | null> => {
    const key = quoteKey(addr, subtotal, c);
    if (addr.trim().length < 6 || !lines.length) { setQuote({ kind: "none" }); return null; }
    const my = ++seq.current;
    setQuote((s) => ({ kind: "loading", q: s.q, key: s.key }));
    try {
      const res = await fetch("/api/delivery/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: lines.map((l) => ({ id: l.id, qty: l.qty })), address: addr, lat: c?.lat ?? null, lng: c?.lng ?? null }),
      });
      const q = (await res.json().catch(() => ({ ok: false }))) as Quote;
      if (my !== seq.current) return null;
      if (!res.ok || !q.ok) { setQuote({ kind: "error", msg: q.error ?? "We couldn't work out the delivery fee. The estimate below applies." }); return null; }
      setQuote({ kind: "ready", q, key });
      return q;
    } catch {
      if (my === seq.current) setQuote({ kind: "error", msg: "We couldn't reach the server to price delivery. The estimate below applies." });
      return null;
    }
  }, [lines, subtotal]);

  // Price delivery as the customer types (after a short pause), and again when the cart changes.
  useEffect(() => {
    if (address.trim().length < 10) return;
    const t = setTimeout(() => { getQuote(address, coords); }, 900);
    return () => clearTimeout(t);
  }, [address, coords, getQuote]);

  const pinMyLocation = () => {
    if (!("geolocation" in navigator)) { setLocMsg("Your browser can't share location. Type your address instead."); return; }
    setLocMsg("Getting your location…");
    navigator.geolocation.getCurrentPosition(
      (p) => { setCoords({ lat: p.coords.latitude, lng: p.coords.longitude }); setLocMsg("📍 Pin added from your location. Keep your full address above for the rider."); },
      () => setLocMsg("Location not shared. Type your full address instead."),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  };

  const checkout = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const customer = {
      name: String(f.get("name")).trim(), email: String(f.get("email")).trim(), phone: String(f.get("phone")).trim(),
      address: String(f.get("address")).trim(), note: String(f.get("note") ?? "").trim(), lat: coords?.lat ?? null, lng: coords?.lng ?? null,
    };
    rememberEmail(customer.email, customer.name);
    if (!PAYSTACK_KEY) {
      setStatus({ kind: "error", msg: `Online payment is not available yet. ${site.phone ? `Call or WhatsApp us on ${site.phone}` : `Email us at ${site.email}`} to complete your order.` });
      return;
    }
    setStatus({ kind: "busy" });
    // Make sure the delivery price is current before taking payment (live quotes expire).
    let q = live;
    const stale = !q || (q.expiresAt && new Date(q.expiresAt).getTime() - Date.now() < 60_000);
    if (stale) {
      const fresh = await getQuote(customer.address, coords);
      if (fresh?.ok && q && fresh.fee !== q.fee) {
        setStatus({ kind: "error", msg: `The delivery fee changed to ${fresh.fee ? naira(fresh.fee) : "free"}. Check the total and tap Pay again.` });
        return;
      }
      if (fresh?.ok && !q && fresh.fee !== flatFee) {
        setStatus({ kind: "error", msg: `Delivery to this address is ${fresh.fee ? naira(fresh.fee) : "free"}. Check the total and tap Pay again.` });
        return;
      }
      q = fresh;
    }
    const fee = q?.ok ? q.fee ?? flatFee : flatFee;
    const amount = toKobo(subtotal + fee);
    try {
      await loadPaystack();
      const { data } = (await getSupabase()?.auth.getUser()) ?? { data: { user: null } };
      const reference = `CG-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      new window.PaystackPop!().newTransaction({
        key: PAYSTACK_KEY,
        email: customer.email,
        amount,
        currency: "NGN",
        reference,
        metadata: { customer_name: customer.name, phone: customer.phone, delivery_fee: fee, delivery_provider: q?.provider ?? "flat" },
        onSuccess: async (tx: { reference: string }) => {
          const res = await fetch("/api/paystack/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference: tx.reference, items: lines.map((l) => ({ id: l.id, qty: l.qty })), customer, quoteToken: q?.ok ? q.token : undefined, userId: data.user?.id ?? null }),
          });
          const out = await res.json().catch(() => ({}));
          if (res.ok && out.ok) {
            clear();
            const dl = out.delivery as { status?: string; trackingUrl?: string | null } | undefined;
            const booked = dl?.trackingUrl || (dl?.status && !["not_booked", "booking_failed", "wallet_low", "booking"].includes(dl.status));
            setDone({
              reference: tx.reference, orderNumber: out.orderNumber, trackingUrl: dl?.trackingUrl ?? null, deliveryStatus: dl?.status,
              msg: booked ? "Payment received and your rider is booked." : dl?.status === "booking" ? "Payment received. We're booking your rider now." : "Payment received. We'll contact you to arrange delivery.",
            });
            setStatus({ kind: "ok" });
          } else {
            setStatus({ kind: "error", msg: out.error ?? "We could not confirm your payment. Please contact us with your reference: " + tx.reference });
          }
        },
        onCancel: () => setStatus({ kind: "idle" }),
      });
    } catch (err) {
      setStatus({ kind: "error", msg: (err as Error).message });
    }
  };

  if (status.kind === "ok" && done) {
    return (
      <section className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="font-script text-3xl text-pink">Thank you!</p>
        <p className="mt-3 text-lg text-forest">{done.msg}</p>
        <p className="mt-2 text-sm text-muted">Order {done.orderNumber ?? ""} · reference <span className="break-all">{done.reference}</span></p>
        <div className="mt-8 flex flex-col items-center gap-3">
          {done.trackingUrl && <a href={done.trackingUrl} target="_blank" rel="noopener noreferrer" className="btn-pink w-full max-w-xs">Track rider live</a>}
          <Link href={`/order/${encodeURIComponent(done.reference)}`} className={done.trackingUrl ? "text-sm font-bold text-forest hover:text-pink" : "btn-pink w-full max-w-xs"}>See order status</Link>
          <Link href="/shop" className="text-sm font-bold text-forest hover:text-pink">Continue shopping</Link>
        </div>
      </section>
    );
  }

  if (!lines.length) {
    return (
      <section className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-xl font-bold text-forest">Your cart is empty.</p>
        <p className="mt-2 text-muted">Find something lovely for someone special.</p>
        <Link href="/shop" className="btn-pink mt-8">Go to shop</Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-site px-4 py-10 lg:py-16">
      <div className="grid gap-10 lg:grid-cols-[1fr_400px]">
        <div>
          <div className="hidden grid-cols-[1fr_120px_140px_120px_40px] gap-4 border-b border-line pb-3 text-sm font-bold uppercase tracking-wide text-forest md:grid">
            <span>Product</span><span>Price</span><span>Quantity</span><span>Subtotal</span><span />
          </div>
          <ul className="divide-y divide-line">
            {lines.map((l) => (
              <li key={l.id} className="grid grid-cols-[80px_1fr] items-center gap-4 py-5 md:grid-cols-[1fr_120px_140px_120px_40px]">
                <Link href={`/product/${l.slug}`} className="flex items-center gap-4 md:col-span-1">
                  <img src={l.image} alt={l.name} className="h-20 w-20 rounded-lg bg-cream object-cover" />
                  <span className="hidden font-semibold text-ink hover:text-pink md:block">{l.name}</span>
                </Link>
                <div className="space-y-2 md:contents">
                  <Link href={`/product/${l.slug}`} className="block font-semibold text-ink md:hidden">{l.name}</Link>
                  <span className="block text-sm text-muted md:text-base md:text-ink">{naira(l.price)}</span>
                  <div className="flex h-10 w-fit items-center rounded-full border border-line">
                    <button type="button" aria-label={`Decrease ${l.name}`} onClick={() => setQty(l.id, l.qty - 1)} className="h-full w-9">&minus;</button>
                    <span className="w-7 text-center text-sm font-semibold">{l.qty}</span>
                    <button type="button" aria-label={`Increase ${l.name}`} onClick={() => setQty(l.id, l.qty + 1)} className="h-full w-9">+</button>
                  </div>
                  <span className="block font-bold text-price">{naira(l.qty * l.price)}</span>
                  <button type="button" aria-label={`Remove ${l.name}`} onClick={() => remove(l.id)} className="text-muted hover:text-pink"><TrashIcon /></button>
                </div>
              </li>
            ))}
          </ul>
          <Link href="/shop" className="mt-4 inline-block text-sm font-bold text-forest hover:text-pink">&larr; Continue shopping</Link>
        </div>

        <form onSubmit={checkout} className="h-fit rounded-2xl bg-cream p-6 lg:p-8">
          <h2 className="text-xl font-bold text-forest">Order Summary</h2>
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between"><dt>Subtotal</dt><dd className="font-semibold">{naira(subtotal)}</dd></div>
            <div className="flex justify-between gap-3">
              <dt>Delivery{isEstimate && delivery > 0 ? <span className="text-muted"> (estimate)</span> : null}</dt>
              <dd className="shrink-0 font-semibold" aria-live="polite">{quote.kind === "loading" ? <span className="text-muted">Calculating…</span> : delivery ? naira(delivery) : "Free"}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold">Total</dt><dd className="font-bold text-price">{naira(total)}</dd></div>
          </dl>
          <DeliveryNote quote={quote} live={live} hasAddress={address.trim().length >= 6} />
          {site.freeDeliveryFrom > 0 && <p className="mt-2 text-xs text-muted">Free delivery on orders from {naira(site.freeDeliveryFrom)}.</p>}
          <div className="mt-6 space-y-3">
            <label className="block"><span className="sr-only">Full name</span><input name="name" required placeholder="Full name" className="field" /></label>
            <label className="block"><span className="sr-only">Email</span><input name="email" type="email" required placeholder="Email address" className="field" onBlur={(e) => rememberEmail(e.currentTarget.value, (e.currentTarget.form?.elements.namedItem("name") as HTMLInputElement | null)?.value)} /></label>
            <label className="block"><span className="sr-only">Phone</span><input name="phone" type="tel" required placeholder="Phone number" className="field" /></label>
            <label className="block">
              <span className="sr-only">Delivery address</span>
              <textarea name="address" required rows={3} placeholder="Delivery address (house no., street, area, city)" className="field" value={address}
                onChange={(e) => setAddress(e.target.value)} onBlur={(e) => { if (e.currentTarget.value.trim().length >= 6 && !live) getQuote(e.currentTarget.value, coords); }} />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <button type="button" onClick={pinMyLocation} className="font-bold text-forest underline-offset-2 hover:text-pink hover:underline">📍 Use my current location</button>
              {coords && <button type="button" onClick={() => { setCoords(null); setLocMsg(null); }} className="text-muted hover:text-pink">Remove pin</button>}
            </div>
            {locMsg && <p className="text-xs text-muted">{locMsg}</p>}
            <label className="block"><span className="sr-only">Note for the rider</span><input name="note" maxLength={300} placeholder="Note for the rider (optional)" className="field" /></label>
          </div>
          <button type="submit" disabled={status.kind === "busy" || quote.kind === "loading"} className="btn-pink mt-5 w-full py-3.5 disabled:opacity-60">
            {status.kind === "busy" ? "Opening payment..." : quote.kind === "loading" ? "Checking delivery fee..." : `Pay ${naira(total)} with Paystack`}
          </button>
          {status.kind === "error" && <p role="alert" className="mt-3 text-sm text-pink-dark">{status.msg}</p>}
          <p className="mt-3 text-center text-xs text-muted">Secure payment by card, bank transfer or USSD.</p>
        </form>
      </div>
    </section>
  );
}

/** One line under the totals: where the delivery price came from. */
function DeliveryNote({ quote, live, hasAddress }: { quote: QuoteState; live: Quote | null; hasAddress: boolean }) {
  let text: string | null = null;
  let warn = false;
  if (quote.kind === "error") { text = quote.msg ?? null; warn = true; }
  else if (live?.notice) { text = live.notice; warn = live.provider === "flat"; }
  else if (live?.provider === "chowdeck") text = live.free ? "Free delivery by a Chowdeck rider." : "Live price from Chowdeck for your address. We'll arrange your rider once your order is confirmed.";
  else if (!hasAddress) text = "Enter your delivery address to see the exact delivery fee.";
  if (!text) return null;
  return <p className={`mt-3 rounded-lg px-3 py-2 text-xs leading-relaxed ${warn ? "bg-white text-ink" : "bg-white/60 text-muted"}`}>{text}</p>;
}
