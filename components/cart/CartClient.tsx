"use client";

import Link from "next/link";
import { useState } from "react";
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

export default function CartClient() {
  const site = useSite();
  const { lines, setQty, remove, subtotal, clear, rememberEmail } = useCart();
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "ok" | "error"; msg?: string }>({ kind: "idle" });
  const delivery = deliveryFor(subtotal, site);
  const total = subtotal + delivery;

  const checkout = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const customer = { name: String(f.get("name")), email: String(f.get("email")), phone: String(f.get("phone")), address: String(f.get("address")) };
    rememberEmail(customer.email, customer.name);
    if (!PAYSTACK_KEY) {
      setStatus({ kind: "error", msg: `Online payment is not available yet. ${site.phone ? `Call or WhatsApp us on ${site.phone}` : `Email us at ${site.email}`} to complete your order.` });
      return;
    }
    setStatus({ kind: "busy" });
    try {
      await loadPaystack();
      const { data } = (await getSupabase()?.auth.getUser()) ?? { data: { user: null } };
      const reference = `CG-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
      new window.PaystackPop!().newTransaction({
        key: PAYSTACK_KEY,
        email: customer.email,
        amount: toKobo(total),
        currency: "NGN",
        reference,
        metadata: { customer_name: customer.name, phone: customer.phone },
        onSuccess: async (tx: { reference: string }) => {
          const res = await fetch("/api/paystack/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reference: tx.reference, items: lines.map((l) => ({ id: l.id, qty: l.qty })), customer, userId: data.user?.id ?? null }),
          });
          const out = await res.json().catch(() => ({}));
          if (res.ok && out.ok) {
            clear();
            setStatus({ kind: "ok", msg: `Payment received. Your order reference is ${tx.reference}. We'll call you to arrange delivery.` });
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

  if (status.kind === "ok") {
    return (
      <section className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="font-script text-3xl text-pink">Thank you!</p>
        <p className="mt-3 text-lg text-forest">{status.msg}</p>
        <Link href="/shop" className="btn-pink mt-8">Continue shopping</Link>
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
            <div className="flex justify-between"><dt>Delivery</dt><dd className="font-semibold">{delivery ? naira(delivery) : "Free"}</dd></div>
            <div className="flex justify-between border-t border-line pt-3 text-base"><dt className="font-bold">Total</dt><dd className="font-bold text-price">{naira(total)}</dd></div>
          </dl>
          <p className="mt-2 text-xs text-muted">Free delivery on orders from {naira(site.freeDeliveryFrom)}.</p>
          <div className="mt-6 space-y-3">
            <label className="block"><span className="sr-only">Full name</span><input name="name" required placeholder="Full name" className="field" /></label>
            <label className="block"><span className="sr-only">Email</span><input name="email" type="email" required placeholder="Email address" className="field" onBlur={(e) => rememberEmail(e.currentTarget.value, (e.currentTarget.form?.elements.namedItem("name") as HTMLInputElement | null)?.value)} /></label>
            <label className="block"><span className="sr-only">Phone</span><input name="phone" type="tel" required placeholder="Phone number" className="field" /></label>
            <label className="block"><span className="sr-only">Delivery address</span><textarea name="address" required rows={3} placeholder="Delivery address" className="field" /></label>
          </div>
          <button type="submit" disabled={status.kind === "busy"} className="btn-pink mt-5 w-full py-3.5 disabled:opacity-60">
            {status.kind === "busy" ? "Opening payment..." : `Pay ${naira(total)} with Paystack`}
          </button>
          {status.kind === "error" && <p role="alert" className="mt-3 text-sm text-pink-dark">{status.msg}</p>}
          <p className="mt-3 text-center text-xs text-muted">Secure payment by card, bank transfer or USSD.</p>
        </form>
      </div>
    </section>
  );
}
