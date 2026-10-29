"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin/client";
import type { Dashboard } from "@/lib/admin/dashboard";
import { formatKobo } from "@/lib/admin/money";
import { Card, ErrorNote, fmtDate, Loading, PageHeader, StatusBadge } from "@/components/admin/ui";

function Stat({ label, value, sub, href }: { label: string; value: string; sub?: string; href?: string }) {
  const inner = (
    <Card className="h-full p-4 transition hover:border-pink/40">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1.5 break-words text-[22px] font-extrabold leading-tight text-forest lg:text-[26px]">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted">{sub}</p>}
    </Card>
  );
  return href ? <Link href={href} className="block">{inner}</Link> : inner;
}

export default function AdminDashboard() {
  const [d, setD] = useState<Dashboard | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { adminApi.dashboard().then(setD).catch((e) => setErr(e.message)); }, []);

  return (
    <>
      <PageHeader title="Dashboard" sub="Sales and stock at a glance (Lagos time)." />
      {err && <ErrorNote>{err}</ErrorNote>}
      {!d && !err && <Loading />}
      {d && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Sales today" value={formatKobo(d.todayKobo)} sub={`${d.todayOrders} order${d.todayOrders === 1 ? "" : "s"}`} href="/admin/orders" />
            <Stat label="Last 7 days" value={formatKobo(d.weekKobo)} sub={`${d.weekOrders} order${d.weekOrders === 1 ? "" : "s"}`} href="/admin/orders" />
            <Stat label="New customers" value={String(d.newCustomers)} sub="last 7 days" href="/admin/customers" />
            <Stat label="Abandoned carts" value={String(d.abandonedCarts)} sub="not paid yet" href="/admin/carts" />
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 className="font-bold text-forest">Recent orders</h2>
                <Link href="/admin/orders" className="text-sm font-semibold text-pink hover:text-pink-dark">All orders</Link>
              </div>
              {d.recentOrders.length ? (
                <ul className="divide-y divide-line">
                  {d.recentOrders.map((o) => (
                    <li key={o.id}>
                      <Link href={`/admin/orders?open=${o.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-neutral-50">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{o.customerName || o.email}</p>
                          <p className="text-xs text-muted">{o.orderNumber} · {fmtDate(o.createdAt)}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-bold text-ink">{formatKobo(o.amountKobo)}</p>
                          <StatusBadge status={o.status} />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-4 py-8 text-center text-sm text-muted">No orders yet.</p>}
            </Card>

            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 className="font-bold text-forest">Low stock</h2>
                <Link href="/admin/products?filter=low" className="text-sm font-semibold text-pink hover:text-pink-dark">Restock</Link>
              </div>
              {d.lowStock.length ? (
                <ul className="divide-y divide-line">
                  {d.lowStock.slice(0, 8).map((p) => (
                    <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                      <img src={p.image} alt="" className="h-10 w-10 shrink-0 rounded-md border border-line object-cover" />
                      <p className="min-w-0 flex-1 truncate text-sm text-ink">{p.name}</p>
                      <span className={`shrink-0 text-sm font-bold ${p.stock === 0 ? "text-red-700" : "text-amber-700"}`}>{p.stock === 0 ? "Out" : `${p.stock} left`}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="px-4 py-8 text-center text-sm text-muted">Everything is well stocked.</p>}
            </Card>
          </div>
        </div>
      )}
    </>
  );
}
