"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi } from "@/lib/admin/client";
import { formatKobo, koboToInput, parseNairaToKobo } from "@/lib/admin/money";
import { isLowStock } from "@/lib/admin/dashboard";
import { PRODUCT_FLAGS, slugify, type ACategory, type AProduct } from "@/lib/admin/types";
import { useAdmin } from "@/components/admin/AdminShell";
import { Badge, Button, Card, cx, Empty, ErrorNote, Field, Input, Loading, PageHeader, SearchBox, Select, Sheet, TextArea, Toggle } from "@/components/admin/ui";

type Form = { id?: number; name: string; slug: string; category: string; price: string; oldPrice: string; stock: string; threshold: string; image: string; description: string; rating: string; tags: string[]; active: boolean };
const toForm = (p: AProduct): Form => ({
  id: p.id, name: p.name, slug: p.slug, category: p.category, price: koboToInput(p.priceKobo), oldPrice: koboToInput(p.oldPriceKobo),
  stock: String(p.stock), threshold: String(p.lowStockThreshold), image: p.image, description: p.description, rating: String(p.rating), tags: [...p.tags], active: p.active,
});

export default function ProductsPage() {
  const { toast } = useAdmin();
  const [list, setList] = useState<AProduct[] | null>(null);
  const [cats, setCats] = useState<ACategory[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [filter, setFilter] = useState("all");
  const [form, setForm] = useState<Form | null>(null);
  const [lowDefault, setLowDefault] = useState(5);

  const load = useCallback(() => {
    adminApi.products().then(setList).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => {
    load();
    adminApi.categories().then(setCats).catch(() => {});
    adminApi.content().then((c) => c.private && setLowDefault(c.private.lowStockDefault)).catch(() => {});
    const f = new URLSearchParams(window.location.search).get("filter");
    if (f) setFilter(f);
  }, [load]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (list ?? []).filter((p) =>
      (!s || p.name.toLowerCase().includes(s) || p.slug.includes(s)) &&
      (!cat || p.category === cat) &&
      (filter === "all" || (filter === "active" && p.active) || (filter === "hidden" && !p.active) || (filter === "low" && isLowStock(p)) || (filter === "out" && p.stock === 0) ||
        PRODUCT_FLAGS.some((f) => f.tag === filter && p.tags.includes(f.tag))),
    );
  }, [list, q, cat, filter]);
  const catName = (slug: string) => cats.find((c) => c.slug === slug)?.name ?? slug;

  const blank = (): Form => ({ name: "", slug: "", category: cats[0]?.slug ?? "", price: "", oldPrice: "", stock: "0", threshold: String(lowDefault), image: "", description: "", rating: "5", tags: [], active: true });

  return (
    <>
      <PageHeader title="Products" sub={list ? `${list.length} products` : undefined} action={<Button onClick={() => setForm(blank())}>+ Add product</Button>} />
      <Card className="mb-4 p-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchBox value={q} onChange={setQ} placeholder="Search products" />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className="sm:w-48">
              <option value="">Category: all</option>
              {cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </Select>
            <Select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter" className="sm:w-40">
              <option value="all">Show: all</option>
              <option value="active">Visible</option>
              <option value="hidden">Hidden</option>
              <option value="low">Low stock</option>
              <option value="out">Out of stock</option>
              {PRODUCT_FLAGS.map((f) => <option key={f.tag} value={f.tag}>{f.label}</option>)}
            </Select>
          </div>
        </div>
      </Card>
      {err && <ErrorNote>{err}</ErrorNote>}
      {!list && !err && <Loading />}
      {list && (shown.length ? (
        <Card>
          <ul className="divide-y divide-line">
            {shown.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => setForm(toForm(p))} className="flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-neutral-50 sm:px-4">
                  <img src={p.image} alt="" className={cx("h-14 w-14 shrink-0 rounded-lg border border-line bg-white object-cover", !p.active && "opacity-50")} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{p.name}</p>
                    <p className="truncate text-xs text-muted">{catName(p.category)}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {!p.active && <Badge>Hidden</Badge>}
                      {p.stock === 0 ? <Badge tone="red">Out of stock</Badge> : isLowStock(p) ? <Badge tone="amber">{p.stock} left</Badge> : null}
                      {p.tags.filter((t) => t !== "new").slice(0, 2).map((t) => <Badge key={t} tone="pink">{PRODUCT_FLAGS.find((f) => f.tag === t)?.label ?? t}</Badge>)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-bold text-price">{formatKobo(p.priceKobo)}</p>
                    <p className="text-xs text-muted">Stock {p.stock}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : <Empty>No products match.</Empty>)}

      {form && (
        <ProductForm
          initial={form}
          cats={cats}
          onClose={() => setForm(null)}
          onSaved={(p, isNew) => { setForm(null); toast(isNew ? `"${p.name}" added` : `"${p.name}" saved`); load(); }}
          onDeleted={(msg) => { setForm(null); toast(msg); load(); }}
        />
      )}
    </>
  );
}

function ProductForm({ initial, cats, onClose, onSaved, onDeleted }: { initial: Form; cats: ACategory[]; onClose: () => void; onSaved: (p: AProduct, isNew: boolean) => void; onDeleted: (msg: string) => void }) {
  const [f, setF] = useState<Form>(initial);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const isNew = !f.id;

  const save = async () => {
    setErr(null);
    const priceKobo = parseNairaToKobo(f.price);
    const oldPriceKobo = f.oldPrice.trim() ? parseNairaToKobo(f.oldPrice) : null;
    if (!f.name.trim()) return setErr("Enter the product name.");
    if (priceKobo == null) return setErr("Enter a valid price, e.g. 8000 or 2916.67.");
    if (f.oldPrice.trim() && oldPriceKobo == null) return setErr("The old price isn't a valid amount.");
    const stock = Number(f.stock), threshold = Number(f.threshold);
    if (!Number.isInteger(stock) || stock < 0) return setErr("Stock must be a whole number (0 or more).");
    if (!Number.isInteger(threshold) || threshold < 0) return setErr("Low-stock alert must be a whole number.");
    setBusy(true);
    try {
      const p = await adminApi.saveProduct({
        ...(f.id ? { id: f.id } : {}), name: f.name.trim(), slug: f.slug.trim() || slugify(f.name), category: f.category, priceKobo, oldPriceKobo,
        stock, lowStockThreshold: threshold, image: f.image.trim() || "/images/logo.png", description: f.description, rating: Number(f.rating) || 5, tags: f.tags, active: f.active,
      } as AProduct);
      onSaved(p, isNew);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!f.id || !confirm(`Delete "${f.name}"? This can't be undone.`)) return;
    setBusy(true);
    try { onDeleted((await adminApi.deleteProduct(f.id)) ?? `"${f.name}" deleted`); }
    catch (e) { setErr((e as Error).message); setBusy(false); }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true); setErr(null);
    try { set("image", await adminApi.uploadImage(file, f.name || "product")); }
    catch (e) { setErr((e as Error).message); }
    finally { setUploading(false); }
  };

  return (
    <Sheet
      open
      title={isNew ? "Add product" : "Edit product"}
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          {!isNew && <Button variant="danger" onClick={remove} disabled={busy}>Delete</Button>}
          <Button variant="secondary" onClick={onClose} className="ml-auto">Cancel</Button>
          <Button onClick={save} disabled={busy || uploading}>{busy ? "Saving…" : "Save"}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        {err && <ErrorNote>{err}</ErrorNote>}
        <div className="flex items-start gap-3">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-line bg-white">
            {f.image ? <img src={f.image} alt="Product photo" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-muted">No photo</div>}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <label className={cx("inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-forest", uploading && "opacity-60")}>
              {uploading ? "Uploading…" : f.image ? "Change photo" : "Upload photo"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} disabled={uploading} />
            </label>
            <Input value={f.image} onChange={(e) => set("image", e.target.value)} placeholder="or paste an image link" aria-label="Image link" />
          </div>
        </div>
        <Field label="Product name"><Input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Ribena Blackcurrant 1.5L" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Price (₦)"><Input value={f.price} onChange={(e) => set("price", e.target.value)} inputMode="decimal" placeholder="8000" /></Field>
          <Field label="Old price (₦)" hint="Optional, shown crossed out"><Input value={f.oldPrice} onChange={(e) => set("oldPrice", e.target.value)} inputMode="decimal" placeholder="" /></Field>
          <Field label="Stock"><Input value={f.stock} onChange={(e) => set("stock", e.target.value)} inputMode="numeric" /></Field>
          <Field label="Low-stock alert at"><Input value={f.threshold} onChange={(e) => set("threshold", e.target.value)} inputMode="numeric" /></Field>
        </div>
        <Field label="Category">
          <Select value={f.category} onChange={(e) => set("category", e.target.value)}>
            <option value="">No category</option>
            {cats.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </Select>
        </Field>
        <div>
          <p className="mb-1.5 text-[13px] font-semibold text-ink">Show on the homepage as</p>
          <div className="flex flex-wrap gap-2">
            {PRODUCT_FLAGS.map((fl) => {
              const on = f.tags.includes(fl.tag);
              return (
                <button key={fl.tag} type="button" aria-pressed={on} onClick={() => set("tags", on ? f.tags.filter((t) => t !== fl.tag) : [...f.tags, fl.tag])}
                  className={cx("min-h-[38px] rounded-full border px-3.5 text-[13px] font-semibold transition", on ? "border-pink bg-pink text-white" : "border-line bg-white text-ink hover:border-pink")}>
                  {on ? "✓ " : ""}{fl.label}
                </button>
              );
            })}
          </div>
        </div>
        <Toggle checked={f.active} onChange={(v) => set("active", v)} label="Visible in the shop" hint="Turn off to hide it without deleting" />
        <Field label="Rating">
          <Select value={f.rating} onChange={(e) => set("rating", e.target.value)}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)} ({n})</option>)}
          </Select>
        </Field>
        <Field label="Description"><TextArea value={f.description} onChange={(e) => set("description", e.target.value)} rows={4} /></Field>
        <Field label="Link name" hint={`Shop link: /product/${f.slug || slugify(f.name) || "…"}`}><Input value={f.slug} onChange={(e) => set("slug", slugify(e.target.value))} placeholder={slugify(f.name)} /></Field>
      </div>
    </Sheet>
  );
}
