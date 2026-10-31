"use client";
import { useState } from "react";
import { adminApi } from "@/lib/admin/client";
import { formatKobo } from "@/lib/admin/money";
import { ORDER_STATUSES } from "@/lib/admin/roles";
import type { AOrder } from "@/lib/admin/types";
import { useAdmin } from "./AdminShell";
import DeliveryCard from "./DeliveryCard";
import { Button, Card, ErrorNote, Field, fmtDate, Select, Sheet, StatusBadge } from "./ui";

export default function OrderDetail({ order, onClose, onChanged }: { order: AOrder; onClose: () => void; onChanged: (o: AOrder) => void }) {
  const { toast } = useAdmin();
  const [status, setStatus] = useState(order.status);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const subtotal = order.items.reduce((n, i) => n + i.unitPriceKobo * i.qty, 0);
  const delivery = order.delivery?.feeKobo ?? Math.max(0, order.amountKobo - subtotal);

  const saveStatus = async () => {
    setBusy(true); setErr(null);
    try { const o = await adminApi.setOrderStatus(order.id, status); onChanged(o); toast(`${order.orderNumber} marked ${status}`); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };
  const resend = async () => {
    setBusy(true); setErr(null);
    try { toast(await adminApi.resendConfirmation(order.id)); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Sheet open title={`Order ${order.orderNumber}`} onClose={onClose}>
      <div className="space-y-4">
        {err && <ErrorNote>{err}</ErrorNote>}
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2">
            <StatusBadge status={order.status} />
            <p className="text-xs text-muted">{fmtDate(order.createdAt)}</p>
          </div>
          <div className="mt-3 flex gap-2">
            <Field label="Change status" className="min-w-0 flex-1">
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                {!(ORDER_STATUSES as readonly string[]).includes(status) && <option value={status}>{status}</option>}
                {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
              </Select>
            </Field>
            <Button onClick={saveStatus} disabled={busy || status === order.status} className="mt-[26px] shrink-0">Update</Button>
          </div>
        </Card>
        <Card className="p-4 text-sm">
          <h3 className="font-bold text-forest">Customer</h3>
          <p className="mt-2 font-semibold text-ink">{order.customerName || "—"}</p>
          <p className="break-all"><a href={`mailto:${order.email}`} className="text-pink">{order.email}</a></p>
          {order.phone && <p><a href={`tel:${order.phone}`} className="text-pink">{order.phone}</a></p>}
          {order.address && <p className="mt-1 text-muted">{order.address}</p>}
          <Button variant="secondary" size="sm" onClick={resend} disabled={busy} className="mt-3">Resend confirmation email</Button>
        </Card>
        <DeliveryCard order={order} onChanged={onChanged} />
        <Card className="p-4 text-sm">
          <h3 className="font-bold text-forest">Items</h3>
          <ul className="mt-2 divide-y divide-line">
            {order.items.map((i, k) => (
              <li key={k} className="flex justify-between gap-3 py-2">
                <span className="min-w-0">{i.name} <span className="text-muted">× {i.qty}</span></span>
                <span className="shrink-0 font-semibold">{formatKobo(i.unitPriceKobo * i.qty)}</span>
              </li>
            ))}
            {!order.items.length && <li className="py-2 text-muted">No item lines saved.</li>}
          </ul>
          <dl className="mt-2 space-y-1 border-t border-line pt-2">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatKobo(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{formatKobo(delivery)}</dd></div>
            <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd className="text-price">{formatKobo(order.amountKobo)}</dd></div>
          </dl>
          <p className="mt-3 break-all text-xs text-muted">Paystack reference: {order.reference}</p>
        </Card>
      </div>
    </Sheet>
  );
}
