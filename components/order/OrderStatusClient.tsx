"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { naira } from "@/lib/format";
import { DELIVERY_STEPS, stepIndex, type DeliveryStage } from "@/lib/delivery-status";
import { useSite } from "@/lib/site-context";

type Track = {
  ok: boolean; error?: string;
  order?: { orderNumber: string; reference: string; status: string; firstName: string; total: number | null; itemCount: number | null };
  delivery?: { provider: string; status: string | null; stage: DeliveryStage; label: string; trackingUrl: string | null; updatedAt: string | null } | null;
};

const FINAL: DeliveryStage[] = ["delivered", "cancelled"];

/** Order + live delivery status. Refreshes every 30 seconds until the order is delivered. */
export default function OrderStatusClient({ reference }: { reference: string }) {
  const site = useSite();
  const [t, setT] = useState<Track | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try {
        const res = await fetch(`/api/orders/track?ref=${encodeURIComponent(reference)}`, { cache: "no-store" });
        const json = (await res.json()) as Track;
        if (stop) return;
        setT(json);
        if (json.ok && json.delivery && FINAL.includes(json.delivery.stage)) return;
      } catch {
        if (!stop) setT((x) => x ?? { ok: false, error: "We couldn't load your order. Check your connection and refresh." });
      }
      if (!stop) timer = setTimeout(load, 30_000);
    };
    load();
    return () => { stop = true; clearTimeout(timer); };
  }, [reference]);

  const contact = site.phone ? `call or WhatsApp us on ${site.phone}` : `email us at ${site.email}`;

  if (!t) return <section className="mx-auto max-w-xl px-4 py-16 text-center text-muted">Loading your order…</section>;
  if (!t.ok || !t.order) {
    return (
      <section className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-lg font-bold text-forest">We couldn&apos;t find that order.</p>
        <p className="mt-2 text-sm text-muted">{t.error ?? ""} If you&apos;ve paid, {contact} with your reference: <span className="break-all font-semibold text-ink">{reference}</span></p>
        <Link href="/shop" className="btn-pink mt-8">Continue shopping</Link>
      </section>
    );
  }
  const o = t.order, d = t.delivery;
  const idx = d ? stepIndex(d.status) : -1;
  const rider = d && d.provider === "chowdeck" && !["manual", "failed"].includes(d.stage);

  return (
    <section className="mx-auto max-w-xl px-4 py-10 lg:py-14">
      <div className="rounded-2xl bg-cream p-5 sm:p-7">
        <p className="text-sm text-muted">Order <span className="font-semibold text-ink">{o.orderNumber}</span></p>
        <h2 className="mt-1 text-2xl font-bold text-forest">{d ? d.label : "Order received"}</h2>
        {o.firstName && <p className="mt-1 text-sm text-muted">Thanks, {o.firstName}!</p>}

        {rider && d.stage !== "cancelled" && (
          <ol className="mt-6 grid grid-cols-4 gap-1" aria-label="Delivery progress">
            {DELIVERY_STEPS.map((s, i) => (
              <li key={s.stage} className="text-center">
                <span className={`mx-auto block h-2 rounded-full ${i <= idx ? "bg-pink" : "bg-white"}`} />
                <span className={`mt-2 block text-[11px] leading-tight sm:text-xs ${i <= idx ? "font-bold text-forest" : "text-muted"}`}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}

        {d?.trackingUrl && d.stage !== "delivered" && d.stage !== "cancelled" && (
          <a href={d.trackingUrl} target="_blank" rel="noopener noreferrer" className="btn-pink mt-6 w-full py-3.5">Track rider live</a>
        )}
        {d && (d.stage === "manual" || d.stage === "failed") && (
          <p className="mt-4 text-sm text-ink">We&apos;ll be in touch to arrange your delivery. Questions? {contact[0].toUpperCase() + contact.slice(1)}.</p>
        )}
        {d?.stage === "cancelled" && <p className="mt-4 text-sm text-ink">This delivery was cancelled. We&apos;ll contact you to rearrange it, or {contact}.</p>}

        <dl className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
          {o.itemCount != null && <div className="flex justify-between"><dt className="text-muted">Items</dt><dd>{o.itemCount}</dd></div>}
          {o.total != null && <div className="flex justify-between"><dt className="text-muted">Total paid</dt><dd className="font-bold text-price">{naira(o.total)}</dd></div>}
          {d?.updatedAt && <div className="flex justify-between"><dt className="text-muted">Last update</dt><dd>{new Date(d.updatedAt).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</dd></div>}
        </dl>
        {d?.provider === "chowdeck" && <p className="mt-4 text-xs text-muted">Delivered by a Chowdeck rider. This page updates by itself.</p>}
      </div>
      <div className="mt-6 text-center"><Link href="/shop" className="text-sm font-bold text-forest hover:text-pink">&larr; Continue shopping</Link></div>
    </section>
  );
}
