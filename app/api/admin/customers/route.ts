import { NextResponse } from "next/server";
import { body, fail, refreshShop, requireStaff } from "@/lib/admin/server";
import { orderFromRow, ORDER_SELECT_BASIC } from "@/lib/admin/server";
import { isRole } from "@/lib/admin/roles";
import { nairaToKobo } from "@/lib/admin/money";
import type { ACustomer } from "@/lib/admin/types";

export const dynamic = "force-dynamic";

// Admins only: list users with their order totals, or one user's orders (?id=).
export async function GET(req: Request) {
  const ctx = await requireStaff(req, "customers");
  if (ctx instanceof NextResponse) return ctx;
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const { data: prof } = await ctx.db.from("profiles").select("email").eq("id", id).maybeSingle();
    let q = ctx.db.from("orders").select(ORDER_SELECT_BASIC).order("created_at", { ascending: false }).limit(200);
    q = prof?.email ? q.or(`user_id.eq.${id},email.eq."${prof.email.replace(/"/g, "")}"`) : q.eq("user_id", id);
    const { data, error } = await q;
    if (error) return fail(500, error.message);
    return NextResponse.json({ ok: true, orders: (data ?? []).map(orderFromRow) });
  }
  const [p, o] = await Promise.all([
    ctx.db.from("profiles").select("id,email,full_name,phone,role,disabled,created_at").order("created_at", { ascending: false }).limit(2000),
    ctx.db.from("orders").select("user_id,email,amount,status").limit(5000),
  ]);
  if (p.error) return fail(500, p.error.message.includes("profiles") ? "Run supabase/migrations/20261029_admin.sql in Supabase first." : p.error.message);
  const orders = o.data ?? [];
  const customers: ACustomer[] = (p.data ?? []).map((r) => {
    const mine = orders.filter((x) => x.user_id === r.id || (r.email && x.email?.toLowerCase() === r.email.toLowerCase()));
    const paid = mine.filter((x) => !["pending", "failed", "cancelled", "refunded"].includes(x.status));
    return {
      id: r.id, email: r.email ?? "", fullName: r.full_name ?? "", phone: r.phone ?? "", role: isRole(r.role) ? r.role : "customer",
      disabled: !!r.disabled, createdAt: r.created_at, orderCount: mine.length, totalKobo: paid.reduce((n, x) => n + nairaToKobo(x.amount), 0),
    };
  });
  return NextResponse.json({ ok: true, customers });
}

// { id, role } or { id, disabled }
export async function PATCH(req: Request) {
  const ctx = await requireStaff(req, "customers");
  if (ctx instanceof NextResponse) return ctx;
  const b = await body<{ id?: string; role?: string; disabled?: boolean }>(req);
  if (!b?.id) return fail(400, "Missing user id.");
  if (b.id === ctx.user.id) return fail(400, "You can't change your own role or disable yourself.");
  if (b.role !== undefined) {
    if (!isRole(b.role)) return fail(400, "Pick customer, staff or admin.");
    const { error } = await ctx.db.from("profiles").update({ role: b.role }).eq("id", b.id);
    if (error) return fail(500, error.message);
  }
  if (typeof b.disabled === "boolean") {
    // Banning in Supabase Auth stops sign-in; the profile flag stops admin access straight away.
    const { error: aErr } = await ctx.db.auth.admin.updateUserById(b.id, { ban_duration: b.disabled ? "876000h" : "none" });
    if (aErr) return fail(500, aErr.message);
    const { error } = await ctx.db.from("profiles").update({ disabled: b.disabled }).eq("id", b.id);
    if (error) return fail(500, error.message);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const ctx = await requireStaff(req, "customers");
  if (ctx instanceof NextResponse) return ctx;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return fail(400, "Missing user id.");
  if (id === ctx.user.id) return fail(400, "You can't delete your own account here.");
  const { error } = await ctx.db.auth.admin.deleteUser(id);
  if (error) return fail(500, error.message);
  await ctx.db.from("profiles").delete().eq("id", id);
  refreshShop();
  return NextResponse.json({ ok: true });
}
