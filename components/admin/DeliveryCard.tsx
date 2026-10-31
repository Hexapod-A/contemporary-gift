"use client";
import { useState } from "react";
import { adminApi, DEMO, type DeliveryAction } from "@/lib/admin/client";
import { formatKobo } from "@/lib/admin/money";
import { adminDeliveryLabel, canCancelDelivery, canRedeliver, deliveryStage, deliveryTone } from "@/lib/delivery-status";
import type { AOrder } from "@/lib/admin/types";
import { useAdmin } from "./AdminShell";
import { Badge, Button, Card, ErrorNote, fmtDate, Input } from "./ui";

/** Delivery status for one order, with Chowdeck actions: book / retry, refresh, cancel, redelivery. */
export default function DeliveryCard({ order, onChanged }: { order: AOrder; onChanged: (o: AOrder) => void }) {
  const { toast } = useAdmin();
  const d = order.delivery;
  const [busy, setBusy] = useState<DeliveryAction | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState("");
  const [redo, setRedo] = useState<{ feeId: string; amountKobo: number } | null>(null);

  const run = async (action: DeliveryAction, extra: { reason?: string; feeId?: string } = {}) => {
    setBusy(action); setErr(null);
    try {
      const r = await adminApi.deliveryAction(order.id, action, extra);
      if (action === "redelivery_quote" && r.feeId) { setRedo({ feeId: r.feeId, amountKobo: r.amountKobo ?? 0 }); return; }
      if (r.order) onChanged(r.order);
      if (r.message) toast(r.message);
      setCancelling(false); setRedo(null);
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(null); }
  };

  const paid = ["paid", "processing", "shipped", "delivered"].includes(order.status);
  if (!d) {
    return (
      <Card className="p-4 text-sm">
        <h3 className="font-bold text-forest">Delivery</h3>
        <p className="mt-2 text-muted">No delivery details on this order{DEMO ? "" : " (it was placed before Chowdeck delivery was added, or the delivery migration hasn't been run)"}.</p>
        {paid && !DEMO && <Button size="sm" className="mt-3" onClick={() => run("book")} disabled={!!busy}>{busy === "book" ? "Booking…" : "Book Chowdeck rider"}</Button>}
        {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}
      </Card>
    );
  }

  const stage = deliveryStage(d.status);
  const isChowdeck = d.provider === "chowdeck";
  const canBook = paid && order.status !== "delivered" && (!isChowdeck || stage === "failed" || stage === "wallet_low" || stage === "manual" || (stage === "cancelled" && !d.deliveryId));
  return (
    <Card className="p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-forest">Delivery</h3>
        <Badge tone={deliveryTone(d.status)}>{adminDeliveryLabel(d.status)}</Badge>
      </div>
      <dl className="mt-3 space-y-1">
        <div className="flex justify-between gap-3"><dt className="text-muted">Method</dt><dd>{isChowdeck ? "Chowdeck rider" : "Flat fee (arrange yourself)"}</dd></div>
        {d.feeKobo != null && <div className="flex justify-between gap-3"><dt className="text-muted">Customer paid</dt><dd>{d.feeKobo ? formatKobo(d.feeKobo) : "Free"}</dd></div>}
        {d.costKobo != null && <div className="flex justify-between gap-3"><dt className="text-muted">Chowdeck cost</dt><dd>{formatKobo(d.costKobo)}</dd></div>}
        {d.status && <div className="flex justify-between gap-3"><dt className="text-muted">Chowdeck status</dt><dd className="font-mono text-xs">{d.status}</dd></div>}
        {d.reference && <div className="flex justify-between gap-3"><dt className="text-muted">Delivery ref</dt><dd className="break-all text-right font-mono text-xs">{d.reference}</dd></div>}
        {d.updatedAt && <div className="flex justify-between gap-3"><dt className="text-muted">Updated</dt><dd>{fmtDate(d.updatedAt)}</dd></div>}
      </dl>
      {d.note && <p className="mt-2 rounded-lg bg-cream px-3 py-2 text-xs"><strong>Rider note:</strong> {d.note}</p>}
      {d.error && <div className="mt-3"><ErrorNote>{stage === "failed" ? "Booking failed: " : stage === "wallet_low" ? "Not booked, wallet low: " : "Last error: "}{d.error}</ErrorNote></div>}
      {d.trackingUrl && <a href={d.trackingUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block font-semibold text-pink">Open live tracking ↗</a>}

      <div className="mt-3 flex flex-wrap gap-2">
        {canBook && (
          <Button size="sm" onClick={() => run("book")} disabled={!!busy}>
            {busy === "book" ? "Booking…" : stage === "failed" || stage === "wallet_low" ? "Retry booking" : "Book Chowdeck rider"}
          </Button>
        )}
        {isChowdeck && d.deliveryId !== null && stage !== "delivered" && (
          <Button size="sm" variant="secondary" onClick={() => run("refresh")} disabled={!!busy}>{busy === "refresh" ? "Checking…" : "Refresh status"}</Button>
        )}
        {isChowdeck && canCancelDelivery(d.status) && d.deliveryId && !cancelling && (
          <Button size="sm" variant="danger" onClick={() => setCancelling(true)} disabled={!!busy}>Cancel delivery</Button>
        )}
        {isChowdeck && canRedeliver(d.status) && d.deliveryId && !redo && (
          <Button size="sm" variant="secondary" onClick={() => run("redelivery_quote")} disabled={!!busy}>{busy === "redelivery_quote" ? "Getting fee…" : "Request redelivery"}</Button>
        )}
      </div>

      {cancelling && (
        <div className="mt-3 space-y-2 rounded-lg border border-line p-3">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (e.g. customer not available)" />
          <div className="flex gap-2">
            <Button size="sm" variant="danger" onClick={() => run("cancel", { reason })} disabled={!!busy}>{busy === "cancel" ? "Cancelling…" : "Confirm cancel"}</Button>
            <Button size="sm" variant="ghost" onClick={() => setCancelling(false)}>Keep it</Button>
          </div>
        </div>
      )}
      {redo && (
        <div className="mt-3 space-y-2 rounded-lg border border-line p-3">
          <p>Redelivery costs <strong>{formatKobo(redo.amountKobo)}</strong>, taken from the Relay wallet.</p>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => run("redelivery", { feeId: redo.feeId })} disabled={!!busy}>{busy === "redelivery" ? "Requesting…" : "Confirm redelivery"}</Button>
            <Button size="sm" variant="ghost" onClick={() => setRedo(null)}>Not now</Button>
          </div>
        </div>
      )}
      {err && <div className="mt-3"><ErrorNote>{err}</ErrorNote></div>}
      {d.events.length > 1 && (
        <details className="mt-3 text-xs text-muted">
          <summary className="cursor-pointer">History ({d.events.length})</summary>
          <ul className="mt-1 space-y-0.5">{[...d.events].reverse().map((e, i) => <li key={i}>{fmtDate(e.at)} · {e.status}{e.source ? ` · ${e.source}` : ""}</li>)}</ul>
        </details>
      )}
    </Card>
  );
}
