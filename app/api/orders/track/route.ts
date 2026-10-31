import { NextResponse } from "next/server";
import { getDelivery, hasChowdeckKey } from "@/lib/chowdeck";
import { customerDeliveryLabel, deliveryStage } from "@/lib/delivery-status";
import { DELIVERY_ORDER_COLUMNS, refreshDeliveryFromChowdeck } from "@/lib/delivery-updates";
import { orderNumber } from "@/lib/notify/templates";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// GET /api/orders/track?ref=<payment reference>  -> order + delivery status for the customer's order page.
// Shows only the status, first name and totals (no address, phone or email).
// When the saved status is older than 2 minutes, it is refreshed from Chowdeck (so tracking still
// moves even if the webhook isn't set up yet).
export async function GET(req: Request) {
  const ref = new URL(req.url).searchParams.get("ref")?.trim() ?? "";
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(ref)) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });

  const db = getSupabaseAdmin();
  if (!db) {
    if (!(await hasChowdeckKey())) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
    const d = await getDelivery(ref).catch(() => null);
    if (!d?.status) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
    return NextResponse.json({ ok: true, order: { orderNumber: orderNumber(null, ref), reference: ref, status: "paid", firstName: "", total: null, itemCount: null },
      delivery: { provider: "chowdeck", status: d.status, stage: deliveryStage(String(d.status)), label: customerDeliveryLabel(String(d.status)), trackingUrl: d.tracking_url ?? null, updatedAt: new Date().toISOString() } });
  }

  const sel = `${DELIVERY_ORDER_COLUMNS},amount,created_at,order_items(quantity)`;
  let { data: o, error } = await db.from("orders").select(sel).eq("reference", ref).maybeSingle();
  if (error && /column/i.test(error.message)) {
    // Delivery migration not run yet: show the order without delivery details.
    const basic = await db.from("orders").select("id,reference,customer_name,status,amount,created_at,order_items(quantity)").eq("reference", ref).maybeSingle();
    if (!basic.data) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
    const b = basic.data as unknown as { id: number; customer_name: string | null; status: string; amount: number | string; order_items?: { quantity: number }[] };
    return NextResponse.json({ ok: true, order: { orderNumber: orderNumber(b.id, ref), reference: ref, status: b.status, firstName: (b.customer_name ?? "").split(" ")[0], total: Number(b.amount), itemCount: (b.order_items ?? []).reduce((n, i) => n + i.quantity, 0) }, delivery: null });
  }
  if (!o) return NextResponse.json({ ok: false, error: "Order not found." }, { status: 404 });
  let row = o as unknown as Record<string, unknown> & { id: number; status: string; delivery_status: string | null; delivery_provider: string | null; delivery_updated_at: string | null; tracking_url: string | null; customer_name: string | null; amount: number | string; order_items?: { quantity: number }[] };

  const stage = deliveryStage(row.delivery_status);
  const stale = !row.delivery_updated_at || Date.now() - new Date(row.delivery_updated_at).getTime() > 120_000;
  if (row.delivery_provider === "chowdeck" && (await hasChowdeckKey()) && stale && !["delivered", "cancelled", "failed", "manual", "pending"].includes(stage)) {
    try {
      await refreshDeliveryFromChowdeck(db, row as never, "order-page");
      const again = await db.from("orders").select(sel).eq("reference", ref).maybeSingle();
      if (again.data) row = again.data as never;
    } catch (e) { console.error("[track] refresh failed", (e as Error).message); }
  }

  const ds = row.delivery_status;
  return NextResponse.json({
    ok: true,
    order: { orderNumber: orderNumber(row.id, ref), reference: ref, status: row.status, firstName: (row.customer_name ?? "").split(" ")[0], total: Number(row.amount), itemCount: (row.order_items ?? []).reduce((n, i) => n + i.quantity, 0) },
    delivery: { provider: row.delivery_provider ?? "flat", status: ds, stage: deliveryStage(ds), label: customerDeliveryLabel(ds), trackingUrl: row.tracking_url, updatedAt: row.delivery_updated_at },
  });
}
