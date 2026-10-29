"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi } from "@/lib/admin/client";
import { formatKobo } from "@/lib/admin/money";
import { ROLES, type Role } from "@/lib/admin/roles";
import type { ACustomer, AOrder } from "@/lib/admin/types";
import { AdminOnly, useAdmin } from "@/components/admin/AdminShell";
import OrderDetail from "@/components/admin/OrderDetail";
import { Badge, Button, Card, Empty, ErrorNote, Field, fmtDate, Loading, PageHeader, SearchBox, Select, Sheet, StatusBadge } from "@/components/admin/ui";

export default function CustomersPage() {
  return <AdminOnly area="customers"><Customers /></AdminOnly>;
}

function Customers() {
  const { toast, email: myEmail } = useAdmin();
  const [list, setList] = useState<ACustomer[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [open, setOpen] = useState<ACustomer | null>(null);

  const load = useCallback(() => { adminApi.customers().then(setList).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (list ?? []).filter((c) => (!role || c.role === role || (role === "disabled" && c.disabled)) && (!s || [c.fullName, c.email, c.phone].some((v) => v?.toLowerCase().includes(s))));
  }, [list, q, role]);

  return (
    <>
      <PageHeader title="Customers & users" sub={list ? `${list.length} accounts` : undefined} />
      <Card className="mb-4 p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchBox value={q} onChange={setQ} placeholder="Search name, email, phone" />
          <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role" className="sm:w-40">
            <option value="">Everyone</option>
            <option value="customer">Customers</option>
            <option value="staff">Staff</option>
            <option value="admin">Admins</option>
            <option value="disabled">Disabled</option>
          </Select>
        </div>
      </Card>
      {err && <ErrorNote>{err}</ErrorNote>}
      {!list && !err && <Loading />}
      {list && (shown.length ? (
        <Card>
          <ul className="divide-y divide-line">
            {shown.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setOpen(c)} className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-neutral-50 sm:px-4">
                  <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pink-cream text-sm font-bold text-pink-dark">{(c.fullName || c.email || "?").slice(0, 1).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{c.fullName || c.email}</p>
                    <p className="truncate text-xs text-muted">{c.email}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {c.role !== "customer" && <Badge tone={c.role === "admin" ? "forest" : "pink"}>{c.role}</Badge>}
                      {c.disabled && <Badge tone="red">Disabled</Badge>}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-ink">{formatKobo(c.totalKobo)}</p>
                    <p className="text-xs text-muted">{c.orderCount} order{c.orderCount === 1 ? "" : "s"}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : <Empty>No accounts match.</Empty>)}
      {open && <CustomerSheet c={open} self={open.email === myEmail} onClose={() => setOpen(null)} onChanged={(msg, remove) => { toast(msg); if (remove) setOpen(null); load(); }} onUpdate={setOpen} />}
    </>
  );
}

function CustomerSheet({ c, self, onClose, onChanged, onUpdate }: { c: ACustomer; self: boolean; onClose: () => void; onChanged: (msg: string, remove?: boolean) => void; onUpdate: (c: ACustomer) => void }) {
  const [orders, setOrders] = useState<AOrder[] | null>(null);
  const [role, setRole] = useState<Role>(c.role);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [openOrder, setOpenOrder] = useState<AOrder | null>(null);
  useEffect(() => { adminApi.customerOrders(c).then(setOrders).catch((e) => setErr(e.message)); }, [c]);

  const act = async (fn: () => Promise<void>, msg: string, patch?: Partial<ACustomer>, remove?: boolean) => {
    setBusy(true); setErr(null);
    try { await fn(); if (patch) onUpdate({ ...c, ...patch }); onChanged(msg, remove); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Sheet open title={c.fullName || c.email} onClose={onClose}>
      <div className="space-y-4">
        {err && <ErrorNote>{err}</ErrorNote>}
        <Card className="p-4 text-sm">
          <p className="break-all font-semibold text-ink">{c.email}</p>
          {c.phone && <p className="text-muted">{c.phone}</p>}
          <p className="mt-1 text-xs text-muted">Joined {fmtDate(c.createdAt, false)} · {c.orderCount} orders · {formatKobo(c.totalKobo)} spent</p>
          {c.disabled && <p className="mt-2"><Badge tone="red">Disabled: can&apos;t sign in</Badge></p>}
        </Card>
        {self ? (
          <p className="rounded-lg bg-neutral-100 px-3 py-2 text-sm text-muted">This is your own account, so its role can&apos;t be changed here.</p>
        ) : (
          <Card className="space-y-3 p-4">
            <div className="flex gap-2">
              <Field label="Role" className="min-w-0 flex-1" hint="Staff: products, orders, carts, content. Admin: everything.">
                <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                  {ROLES.map((r) => <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>)}
                </Select>
              </Field>
              <Button onClick={() => act(() => adminApi.updateCustomer(c.id, { role }), `Role changed to ${role}`, { role })} disabled={busy || role === c.role} className="mt-[26px] shrink-0">Save</Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" disabled={busy} onClick={() => act(() => adminApi.updateCustomer(c.id, { disabled: !c.disabled }), c.disabled ? "Account enabled" : "Account disabled", { disabled: !c.disabled })}>
                {c.disabled ? "Enable account" : "Disable account"}
              </Button>
              <Button variant="danger" disabled={busy} onClick={() => confirm(`Delete ${c.email}? Their login is removed; past orders are kept.`) && act(() => adminApi.deleteCustomer(c.id), "Account deleted", undefined, true)}>
                Delete account
              </Button>
            </div>
          </Card>
        )}
        <div>
          <h3 className="mb-2 font-bold text-forest">Orders</h3>
          {!orders && <Loading />}
          {orders && (orders.length ? (
            <Card>
              <ul className="divide-y divide-line">
                {orders.map((o) => (
                  <li key={o.id}>
                    <button type="button" onClick={() => setOpenOrder(o)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-neutral-50">
                      <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{o.orderNumber}</p><p className="text-xs text-muted">{fmtDate(o.createdAt)}</p></div>
                      <div className="shrink-0 text-right"><p className="text-sm font-bold">{formatKobo(o.amountKobo)}</p><StatusBadge status={o.status} /></div>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : <Empty>No orders yet.</Empty>)}
        </div>
      </div>
      {openOrder && <OrderDetail order={openOrder} onClose={() => setOpenOrder(null)} onChanged={(o) => { setOrders((l) => l?.map((x) => (x.id === o.id ? o : x)) ?? null); setOpenOrder(o); }} />}
    </Sheet>
  );
}
