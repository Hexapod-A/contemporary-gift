import { NextResponse } from "next/server";
import { body, fail, refreshShop, requireStaff } from "@/lib/admin/server";
import { cartFromRow } from "@/lib/admin/server";
import { cartTokenSecret, signCartToken } from "@/lib/cart-token";
import { cleanLines } from "@/lib/carts";
import { sendEmail } from "@/lib/notify/email";
import { abandonedCartEmail, siteUrl } from "@/lib/notify/templates";

export const dynamic = "force-dynamic";
const COLS = "id,email,customer_name,items,updated_at,reminded_at,recovered_at";

export async function GET(req: Request) {
  const ctx = await requireStaff(req, "carts");
  if (ctx instanceof NextResponse) return ctx;
  const { data, error } = await ctx.db.from("carts").select(COLS).order("updated_at", { ascending: false }).limit(500);
  if (error) return fail(500, error.message);
  return NextResponse.json({ ok: true, carts: (data ?? []).map(cartFromRow) });
}

// { id, action: "recover" | "remind" }
export async function POST(req: Request) {
  const ctx = await requireStaff(req, "carts");
  if (ctx instanceof NextResponse) return ctx;
  const b = await body<{ id?: string; action?: string }>(req);
  if (!b?.id) return fail(400, "Missing cart id.");
  const { data: cart, error } = await ctx.db.from("carts").select(COLS).eq("id", b.id).single();
  if (error || !cart) return fail(404, "Cart not found.");
  if (b.action === "recover") {
    const { data, error: e } = await ctx.db.from("carts").update({ recovered_at: new Date().toISOString() }).eq("id", b.id).select(COLS).single();
    if (e) return fail(500, e.message);
    return NextResponse.json({ ok: true, cart: cartFromRow(data) });
  }
  if (b.action === "remind") {
    const base = siteUrl();
    if (!base) return fail(503, "Set NEXT_PUBLIC_SITE_URL in Vercel so the email can link back to the cart.");
    if (!cartTokenSecret()) return fail(503, "Set CRON_SECRET (or CART_TOKEN_SECRET) in Vercel first.");
    const lines = cleanLines(cart.items).map((l) => ({ name: l.name, qty: l.qty, unitPrice: l.price }));
    const link = `${base}/cart?restore=${encodeURIComponent(signCartToken(cart.id, cartTokenSecret()))}`;
    const mail = abandonedCartEmail(cart.customer_name, lines, link);
    const r = await sendEmail(cart.email, mail.subject, mail.html);
    if (r.skipped) return fail(503, "Email isn't set up yet. Add RESEND_API_KEY and MAIL_FROM in Vercel (see README).");
    if (!r.ok) return fail(502, `The email could not be sent: ${r.error ?? "unknown error"}`);
    const { data } = await ctx.db.from("carts").update({ reminded_at: new Date().toISOString() }).eq("id", b.id).select(COLS).single();
    return NextResponse.json({ ok: true, cart: data ? cartFromRow(data) : null, message: `Reminder sent to ${cart.email}.` });
  }
  return fail(400, "Unknown action.");
}
