"use client";
import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/lib/admin/client";
import type { ACategory, AProduct } from "@/lib/admin/types";
import { useAdmin } from "@/components/admin/AdminShell";
import { Button, Card, Empty, ErrorNote, Input, Loading, PageHeader } from "@/components/admin/ui";

export default function CategoriesPage() {
  const { toast } = useAdmin();
  const [cats, setCats] = useState<ACategory[] | null>(null);
  const [products, setProducts] = useState<AProduct[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [edit, setEdit] = useState<{ id: number; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    adminApi.categories().then(setCats).catch((e) => setErr(e.message));
    adminApi.products().then(setProducts).catch(() => {});
  }, []);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setErr(null);
    try { await fn(); toast(ok); load(); return true; }
    catch (e) { setErr((e as Error).message); return false; }
    finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Categories" sub="Shown in the shop menu, the footer and the shop filters." />
      <Card className="mb-4 p-3">
        <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (name.trim() && (await run(() => adminApi.saveCategory({ name: name.trim() }), `Category "${name.trim()}" added`))) setName(""); }}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category name" aria-label="New category name" />
          <Button type="submit" disabled={busy || !name.trim()} className="shrink-0">Add</Button>
        </form>
      </Card>
      {err && <div className="mb-4"><ErrorNote>{err}</ErrorNote></div>}
      {!cats && !err && <Loading />}
      {cats && (cats.length ? (
        <Card>
          <ul className="divide-y divide-line">
            {cats.map((c) => {
              const n = products.filter((p) => p.category === c.slug).length;
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-2 px-3 py-3 sm:px-4">
                  {edit?.id === c.id ? (
                    <form className="flex w-full gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => adminApi.saveCategory({ id: c.id, name: edit.name.trim() }), "Category renamed")) setEdit(null); }}>
                      <Input value={edit.name} onChange={(e) => setEdit({ id: c.id, name: e.target.value })} aria-label="Category name" autoFocus />
                      <Button type="submit" size="sm" disabled={busy || !edit.name.trim()} className="shrink-0">Save</Button>
                      <Button size="sm" variant="secondary" onClick={() => setEdit(null)} className="shrink-0">Cancel</Button>
                    </form>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{c.name}</p>
                        <p className="text-xs text-muted">{n} product{n === 1 ? "" : "s"} · /shop?category={c.slug}</p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => setEdit({ id: c.id, name: c.name })}>Rename</Button>
                      <Button size="sm" variant="danger" disabled={busy} onClick={() => confirm(`Delete the "${c.name}" category?`) && run(() => adminApi.deleteCategory(c.id), "Category deleted")}>Delete</Button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : <Empty>No categories yet.</Empty>)}
    </>
  );
}
