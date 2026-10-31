"use client";
import { useEffect, useMemo, useState } from "react";
import { adminApi } from "@/lib/admin/client";
import { formatKobo } from "@/lib/admin/money";
import { lagosDayStart } from "@/lib/admin/dashboard";
import { ORDER_STATUSES } from "@/lib/admin/roles";
import type { AOrder } from "@/lib/admin/types";
import OrderDetail from "@/components/admin/OrderDetail";
import { adminDeliveryLabel, deliveryTone } from "@/lib/delivery-status";
import { Badge, Card, Empty, ErrorNote, fmtDate, Loading, PageHeader, SearchBox, Select, StatusBadge } from "@/components/admin/ui";

const RANGES: Record<string, number> = { today: 0, "7d": 6, "30d": 29 };

export default function OrdersPage() {
  const [list, setList] = useState<AOrder[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [range, setRange] = useState("all");
  const [open, setOpen] = useState<AOrder | null>(null);

  useEffect(() => {
    adminApi.orders().then((o) => {
      setList(o);
      const id = Number(new URLSearchParams(window.location.search).get("open"));
      if (id) setOpen(o.find((x) => x.id === id) ?? null);
    }).catch((e) => setErr(e.message));
  }, []);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const from = range in RANGES ? lagosDayStart() - RANGES[range] * 86_400_000 : 0;
    return (list ?? []).filter((o) =>
      (!status || o.status === status || (status === "delivery:failed" && ["booking_failed", "wallet_low"].includes(o.delivery?.status ?? ""))) && new Date(o.createdAt).getTime() >= from &&
      (!s || [o.orderNumber, o.customerName, o.email, o.phone, o.reference].some((v) => v?.toLowerCase().includes(s))));
  }, [list, q, status, range]);

  return (
    <>
      <PageHeader title="Orders" sub={list ? `${shown.length} of ${list.length} orders` : undefined} />
      <Card className="mb-4 p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchBox value={q} onChange={setQ} placeholder="Search name, email, order no." />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className="sm:w-40">
              <option value="">All statuses</option>
              <option value="delivery:failed">Rider booking failed</option>
              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </Select>
            <Select value={range} onChange={(e) => setRange(e.target.value)} aria-label="Date" className="sm:w-36">
              <option value="all">Any date</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </Select>
          </div>
        </div>
      </Card>
      {err && <ErrorNote>{err}</ErrorNote>}
      {!list && !err && <Loading />}
      {list && (shown.length ? (
        <Card>
          <ul className="divide-y divide-line">
            {shown.map((o) => (
              <li key={o.id}>
                <button type="button" onClick={() => setOpen(o)} className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-neutral-50 sm:px-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{o.customerName || o.email}</p>
                    <p className="truncate text-xs text-muted">{o.orderNumber} · {fmtDate(o.createdAt)} · {o.items.reduce((n, i) => n + i.qty, 0)} items</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-ink">{formatKobo(o.amountKobo)}</p>
                    <div className="flex flex-wrap justify-end gap-1">
                      <StatusBadge status={o.status} />
                      {o.delivery?.provider === "chowdeck" && <Badge tone={deliveryTone(o.delivery.status)}>{adminDeliveryLabel(o.delivery.status)}</Badge>}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : <Empty>No orders match.</Empty>)}
      {open && <OrderDetail order={open} onClose={() => setOpen(null)} onChanged={(o) => { setList((l) => l?.map((x) => (x.id === o.id ? o : x)) ?? null); setOpen(o); }} />}
    </>
  );
}
