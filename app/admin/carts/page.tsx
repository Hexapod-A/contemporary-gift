"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi } from "@/lib/admin/client";
import { formatKobo } from "@/lib/admin/money";
import { isAbandoned } from "@/lib/admin/dashboard";
import type { ACart } from "@/lib/admin/types";
import { useAdmin } from "@/components/admin/AdminShell";
import { Badge, Button, Card, Empty, ErrorNote, fmtDate, Loading, PageHeader, Select } from "@/components/admin/ui";

export default function CartsPage() {
  const { toast } = useAdmin();
  const [list, setList] = useState<ACart[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [view, setView] = useState("open");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => { adminApi.carts().then(setList).catch((e) => setErr(e.message)); }, []);
  useEffect(load, [load]);
  const shown = useMemo(() => (list ?? []).filter((c) => (view === "open" ? isAbandoned(c) : view === "recovered" ? !!c.recoveredAt : true)), [list, view]);

  const act = async (c: ACart, action: "recover" | "remind") => {
    setBusy(c.id + action); setErr(null);
    try {
      const r = await adminApi.cartAction(c.id, action);
      toast(r.message ?? (action === "recover" ? "Marked as recovered" : "Reminder sent"));
      if (r.cart) setList((l) => l?.map((x) => (x.id === c.id ? r.cart! : x)) ?? null);
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(null); }
  };

  return (
    <>
      <PageHeader title="Abandoned carts" sub="Saved carts that weren't paid for. The daily job emails one reminder automatically." action={
        <Select value={view} onChange={(e) => setView(e.target.value)} aria-label="Show" className="w-auto">
          <option value="open">Not paid (1h+)</option>
          <option value="recovered">Recovered</option>
          <option value="all">All saved carts</option>
        </Select>
      } />
      {err && <div className="mb-4"><ErrorNote>{err}</ErrorNote></div>}
      {!list && !err && <Loading />}
      {list && (shown.length ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.map((c) => (
            <Card key={c.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{c.customerName || c.email}</p>
                  <p className="truncate text-xs text-muted">{c.email}</p>
                </div>
                <p className="shrink-0 text-sm font-bold text-price">{formatKobo(c.totalKobo)}</p>
              </div>
              <ul className="mt-2 space-y-0.5 text-[13px] text-ink">
                {c.lines.map((l, i) => <li key={i} className="truncate">{l.qty} × {l.name}</li>)}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1 text-xs">
                <Badge>Last active {fmtDate(c.updatedAt)}</Badge>
                {c.remindedAt && <Badge tone="amber">Reminded {fmtDate(c.remindedAt)}</Badge>}
                {c.recoveredAt && <Badge tone="green">Recovered</Badge>}
              </div>
              {!c.recoveredAt && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button size="sm" onClick={() => act(c, "remind")} disabled={!!busy}>{busy === c.id + "remind" ? "Sending…" : "Send reminder now"}</Button>
                  <Button size="sm" variant="secondary" onClick={() => act(c, "recover")} disabled={!!busy}>Mark recovered</Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : <Empty>{view === "open" ? "No abandoned carts right now." : "Nothing here."}</Empty>)}
    </>
  );
}
