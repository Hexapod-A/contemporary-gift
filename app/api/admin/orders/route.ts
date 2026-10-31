import { NextResponse } from "next/server";
import { body, fail, refreshShop, requireStaff } from "@/lib/admin/server";
import { orderFromRow, selectOrders } from "@/lib/admin/server";
import { isOrderStatus } from "@/lib/admin/roles";
import { koboToNaira } from "@/lib/admin/money";
import { sendEmail } from "@/lib/notify/email";
import { orderConfirmationEmail, type OrderInfo } from "@/lib/notify/templates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ctx = await requireStaff(req, "orders");
  if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await selectOrders((sel) => ctx.db.from("orders").select(sel).order("created_at", { ascending: false }).limit(1000));
  if (error) return fail(500, error.message);
  return NextResponse.json({ ok: true, orders: ((data ?? []) as never[]).map(orderFromRow) });
}

// Change the status: { id, status }
export async function PATCH(req: Request) {
  const ctx = await requireStaff(req, "orders");
  if (ctx instanceof NextResponse) return ctx;
  const b = await body<{ id?: number; status?: string }>(req);
  if (!b?.id || !isOrderStatus(b.status)) return fail(400, "Pick a valid status.");
  const patch: Record<string, unknown> = { status: b.status, updated_at: new Date().toISOString() };
  const { error: upErr } = await ctx.db.from("orders").update(patch).eq("id", b.id);
  if (upErr) return fail(500, upErr.message);
  const { data, error } = await selectOrders((sel) => ctx.db.from("orders").select(sel).eq("id", b.id!).single());
  if (error) return fail(500, error.message);
  return NextResponse.json({ ok: true, order: orderFromRow(data as never) });
}

// Resend the customer's confirmation email: { id, action: "resend" }
export async function POST(req: Request) {
  const ctx = await requireStaff(req, "orders");
  if (ctx instanceof NextResponse) return ctx;
  const b = await body<{ id?: number; action?: string }>(req);
  if (!b?.id || b.action !== "resend") return fail(400, "Unknown action.");
  const { data, error } = await selectOrders((sel) => ctx.db.from("orders").select(sel).eq("id", b.id!).single());
  if (error || !data) return fail(404, "Order not found.");
  const o = orderFromRow(data as never);
  const subtotalK = o.items.reduce((n, i) => n + i.unitPriceKobo * i.qty, 0);
  const info: OrderInfo = {
    orderNumber: o.orderNumber, reference: o.reference, customerName: o.customerName, email: o.email, phone: o.phone, address: o.address,
    lines: o.items.map((i) => ({ name: i.name, qty: i.qty, unitPrice: koboToNaira(i.unitPriceKobo) })),
    subtotal: koboToNaira(subtotalK), delivery: koboToNaira(Math.max(0, o.amountKobo - subtotalK)), total: koboToNaira(o.amountKobo),
    trackingUrl: o.delivery?.trackingUrl ?? null,
  };
  const mail = orderConfirmationEmail(info);
  const r = await sendEmail(o.email, mail.subject, mail.html, mail.text);
  if (r.skipped) return fail(503, "Email isn't set up yet. Add RESEND_API_KEY and MAIL_FROM in Vercel (see README).");
  if (!r.ok) return fail(502, `The email could not be sent: ${r.error ?? "unknown error"}`);
  return NextResponse.json({ ok: true, message: `Confirmation sent to ${o.email}.` });
}
