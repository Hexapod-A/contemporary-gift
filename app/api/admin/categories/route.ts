import { NextResponse } from "next/server";
import { body, fail, refreshShop, requireStaff } from "@/lib/admin/server";
import { slugify } from "@/lib/admin/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await requireStaff(req, "categories");
  if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await ctx.db.from("categories").select("id,slug,name").order("id");
  if (error) return fail(500, error.message);
  return NextResponse.json({ ok: true, categories: data ?? [] });
}

export async function POST(req: Request) {
  const ctx = await requireStaff(req, "categories");
  if (ctx instanceof NextResponse) return ctx;
  const c = await body<{ id?: number; name?: string; slug?: string }>(req);
  const name = c?.name?.trim();
  if (!name) return fail(400, "Category name is required.");
  const slug = slugify(c?.slug?.trim() || name);
  if (!slug) return fail(400, "Category name needs letters or numbers.");
  const q = c?.id ? ctx.db.from("categories").update({ name, slug }).eq("id", c.id) : ctx.db.from("categories").insert({ name, slug });
  const { data, error } = await q.select("id,slug,name").single();
  if (error) return fail(error.code === "23505" ? 409 : 500, error.code === "23505" ? "A category with this name already exists." : error.message);
  refreshShop();
  return NextResponse.json({ ok: true, category: data });
}

export async function DELETE(req: Request) {
  const ctx = await requireStaff(req, "categories");
  if (ctx instanceof NextResponse) return ctx;
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!id) return fail(400, "Missing category id.");
  const { data: cat } = await ctx.db.from("categories").select("slug").eq("id", id).maybeSingle();
  if (cat) {
    const { count } = await ctx.db.from("products").select("id", { count: "exact", head: true }).eq("category_slug", cat.slug);
    if (count) return fail(409, `${count} product(s) are in this category. Move them to another category first.`);
  }
  const { error } = await ctx.db.from("categories").delete().eq("id", id);
  if (error) return fail(500, error.message);
  refreshShop();
  return NextResponse.json({ ok: true });
}
