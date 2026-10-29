import { NextResponse } from "next/server";
import { body, fail, refreshShop, requireStaff } from "@/lib/admin/server";
import { productFromRow } from "@/lib/admin/server";
import { koboToNaira } from "@/lib/admin/money";
import { slugify, type AProduct } from "@/lib/admin/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await requireStaff(req, "products");
  if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await ctx.db.from("products").select("*").order("id", { ascending: false });
  if (error) return fail(500, error.message);
  return NextResponse.json({ ok: true, products: (data ?? []).map(productFromRow) });
}

// Create (no id) or update (with id) a product.
export async function POST(req: Request) {
  const ctx = await requireStaff(req, "products");
  if (ctx instanceof NextResponse) return ctx;
  const p = await body<Partial<AProduct>>(req);
  if (!p || !p.name?.trim()) return fail(400, "Product name is required.");
  if (!Number.isInteger(p.priceKobo) || (p.priceKobo as number) < 0) return fail(400, "Enter a valid price.");
  const row = {
    name: p.name.trim(),
    slug: slugify(p.slug?.trim() || p.name),
    category_slug: p.category || null,
    price: koboToNaira(p.priceKobo as number),
    old_price: p.oldPriceKobo == null ? null : koboToNaira(p.oldPriceKobo),
    image: p.image?.trim() || "/images/logo.png",
    rating: Math.min(5, Math.max(1, Math.round(Number(p.rating ?? 5)))),
    description: p.description ?? "",
    tags: Array.isArray(p.tags) ? p.tags.map(String) : [],
    stock: Math.max(0, Math.floor(Number(p.stock ?? 0))),
    low_stock_threshold: Math.max(0, Math.floor(Number(p.lowStockThreshold ?? 5))),
    active: p.active !== false,
  };
  if (!row.slug) return fail(400, "Product name needs letters or numbers.");
  const q = p.id ? ctx.db.from("products").update(row).eq("id", p.id) : ctx.db.from("products").insert(row);
  const { data, error } = await q.select("*").single();
  if (error) return fail(error.code === "23505" ? 409 : 500, error.code === "23505" ? "Another product already uses this name/link. Change the name or link." : error.message);
  refreshShop();
  return NextResponse.json({ ok: true, product: productFromRow(data) });
}

export async function DELETE(req: Request) {
  const ctx = await requireStaff(req, "products");
  if (ctx instanceof NextResponse) return ctx;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!id) return fail(400, "Missing product id.");
  const { error } = await ctx.db.from("products").delete().eq("id", id);
  if (error) {
    // Products that appear in past orders can't be removed; hide them instead.
    if (error.code === "23503") {
      await ctx.db.from("products").update({ active: false }).eq("id", id);
      refreshShop();
      return NextResponse.json({ ok: true, hidden: true, message: "This product is in past orders, so it was hidden instead of deleted." });
    }
    return fail(500, error.message);
  }
  refreshShop();
  return NextResponse.json({ ok: true });
}
