import { NextResponse } from "next/server";
import { cartFromRow, fail, orderFromRow, ORDER_SELECT_BASIC, productFromRow, requireStaff } from "@/lib/admin/server";
import { computeDashboard } from "@/lib/admin/dashboard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await requireStaff(req, "dashboard");
  if (ctx instanceof NextResponse) return ctx;
  const { db } = ctx;
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [p, o, c, k] = await Promise.all([
    db.from("products").select("*").order("id"),
    db.from("orders").select(ORDER_SELECT_BASIC).gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
    db.from("profiles").select("created_at").gte("created_at", since),
    db.from("carts").select("id,email,customer_name,items,updated_at,reminded_at,recovered_at").is("recovered_at", null).limit(1000),
  ]);
  const err = p.error || o.error || c.error || k.error;
  if (err) return fail(500, err.message);
  const dash = computeDashboard(
    (p.data ?? []).map(productFromRow),
    (o.data ?? []).map(orderFromRow),
    (c.data ?? []).map((r) => ({ createdAt: r.created_at })),
    (k.data ?? []).map(cartFromRow),
  );
  return NextResponse.json({ ok: true, dashboard: dash });
}
