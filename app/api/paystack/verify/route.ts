import { after, NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";
import { toKobo } from "@/lib/format";
import { decrementStock, sendLowStockAlerts, sendOrderNotifications } from "@/lib/notify";
import { orderNumber, type OrderInfo } from "@/lib/notify/templates";
import { deliveryFor } from "@/lib/pricing";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getPrivateSettings, getSite } from "@/lib/settings";
import { alertAfterBooking, bookChowdeck, bookingColumns, getDeliverySettings, readQuote, saveDeliveryColumns, type BookingResult } from "@/lib/delivery";

// Rider booking talks to Chowdeck after the payment check; give it room.
export const maxDuration = 60;

// Called by the cart after the Paystack popup reports success.
// 1. Asks Paystack whether the payment really succeeded (secret key, server side only).
// 2. Recomputes the total from our own prices + the signed delivery quote, so a tampered cart or
//    delivery fee can't underpay.
// 3. Saves the order and its items in Supabase (with the delivery quote).
// 4. Books the Chowdeck rider with the quote's fee id. A booking failure never fails the order:
//    it is saved as "booking_failed", the owner is emailed, and Admin > Orders can retry.
// 5. After the reply is sent: takes the items off stock, emails/texts the customer (with the
//    tracking link when there is one), emails the owner, low-stock alerts, cart recovered.
//    These only run the first time an order is confirmed, and can never fail the checkout.

type Body = {
  reference: string;
  items: { id: number; qty: number }[];
  customer: { name: string; email: string; phone: string; address: string; note?: string; lat?: number | null; lng?: number | null };
  quoteToken?: string;
  userId?: string | null;
};

const DELIVERY_COLS = ["delivery_provider", "delivery_status", "delivery_fee", "delivery_cost", "chowdeck_fee_id", "delivery_lat", "delivery_lng", "delivery_note", "delivery_updated_at"];

export async function POST(req: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return NextResponse.json({ ok: false, error: "Payments are not configured." }, { status: 503 });

  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body?.reference || !Array.isArray(body.items) || !body.items.length || !body.customer) {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(body.reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
    cache: "no-store",
  });
  const tx = await res.json();
  if (!res.ok || !tx.status || tx.data?.status !== "success") {
    return NextResponse.json({ ok: false, error: "Payment was not successful." }, { status: 402 });
  }

  const catalog = await getProducts();
  const lines = body.items.map((i) => {
    const p = catalog.find((x) => x.id === i.id);
    if (!p) throw new Error(`Unknown product ${i.id}`);
    return { product: p, qty: Math.max(1, Math.floor(i.qty)) };
  });
  const subtotal = lines.reduce((n, l) => n + l.product.price * l.qty, 0);
  const subtotalKobo = toKobo(subtotal);
  const site = await getSite();

  // Delivery: only the fee inside a valid signed quote is trusted; otherwise the flat fee.
  const quote = readQuote(body.quoteToken, { subtotalKobo, address: body.customer.address ?? "" });
  const claims = quote.ok ? quote.claims : null;
  const deliveryKobo = claims ? claims.ck : toKobo(deliveryFor(subtotal, site));
  const provider = claims?.p === "chowdeck" ? "chowdeck" : "flat";
  const totalKobo = subtotalKobo + deliveryKobo;
  if (tx.data.amount !== totalKobo || tx.data.currency !== "NGN") {
    console.error("[order] amount mismatch", { reference: body.reference, paid: tx.data.amount, expected: totalKobo, quote: quote.ok ? "ok" : quote.error });
    return NextResponse.json({ ok: false, error: `Amount paid does not match the order total. Please contact us with your reference: ${body.reference}` }, { status: 409 });
  }
  const delivery = deliveryKobo / 100;
  const total = totalKobo / 100;
  const lat = claims?.lat ?? null, lng = claims?.lng ?? null;
  const note = String(body.customer.note ?? "").trim().slice(0, 500) || null;

  const info = (id: number | null, trackingUrl?: string | null): OrderInfo => ({
    orderNumber: orderNumber(id, body.reference),
    reference: body.reference,
    customerName: body.customer.name,
    email: body.customer.email,
    phone: body.customer.phone,
    address: body.customer.address,
    lines: lines.map((l) => ({ name: l.product.name, qty: l.qty, unitPrice: l.product.price })),
    subtotal,
    delivery,
    total,
    trackingUrl: trackingUrl ?? null,
    deliveryEstimate: provider === "flat",
  });

  const ds = provider === "chowdeck" ? await getDeliverySettings(site) : null;
  const autoBook = provider === "chowdeck" && !!ds?.autoBook;
  const forBooking = (id: number | null) => ({
    id, reference: body.reference, customerName: body.customer.name, phone: body.customer.phone, email: body.customer.email,
    address: body.customer.address, lat, lng, note, subtotalKobo, feeId: claims?.fid ?? null, costKobo: claims?.cc ?? null,
  });
  const alertTo = await getPrivateSettings();
  const alertOwner = (id: number | null, b: BookingResult) =>
    alertAfterBooking(b, { id, reference: body.reference, customerName: body.customer.name, address: body.customer.address });

  const db = getSupabaseAdmin();
  if (!db) {
    // No database: book the rider anyway and still confirm to the customer and the owner.
    const booking = autoBook ? bookChowdeck(forBooking(null)) : null;
    const quick = booking ? await Promise.race([booking, wait(12_000)]) : null;
    after(async () => {
      const b = booking ? await booking : null;
      if (b) { if (!b.ok) console.error("[delivery] booking failed", body.reference, b.error); await alertOwner(null, b); }
      await sendOrderNotifications(info(null, trackingOf(b)), { email: alertTo.alertEmail, phone: alertTo.alertPhone }).catch((e) => console.error("[order] notify failed", e));
    });
    return NextResponse.json({ ok: true, saved: false, reference: body.reference, delivery: deliveryReply(provider, quick, !!booking) });
  }

  const { data: existing } = await db.from("orders").select("id,status").eq("reference", body.reference).maybeSingle();
  const firstTime = existing?.status !== "paid" && !["processing", "shipped", "delivered"].includes(existing?.status ?? "");

  const row: Record<string, unknown> = {
    reference: body.reference,
    user_id: body.userId ?? null,
    email: body.customer.email,
    customer_name: body.customer.name,
    phone: body.customer.phone,
    address: body.customer.address,
    amount: total,
    status: firstTime ? "paid" : existing?.status ?? "paid",
    paid_at: tx.data.paid_at ?? new Date().toISOString(),
  };
  if (firstTime) {
    Object.assign(row, {
      delivery_provider: provider,
      delivery_status: provider === "chowdeck" ? (autoBook ? "booking" : "not_booked") : "not_booked",
      delivery_fee: delivery,
      delivery_cost: claims?.cc != null ? claims.cc / 100 : null,
      chowdeck_fee_id: claims?.fid ?? null,
      delivery_lat: lat,
      delivery_lng: lng,
      delivery_note: note,
      delivery_updated_at: new Date().toISOString(),
    });
  }
  let saved = await db.from("orders").upsert(row, { onConflict: "reference" }).select("id").single();
  if (saved.error && /delivery_|chowdeck_|column/i.test(saved.error.message)) {
    // The delivery migration hasn't been run yet: save the order without the delivery columns.
    console.error("[order] delivery columns missing, run supabase/migrations/20261031_chowdeck_delivery.sql:", saved.error.message);
    for (const k of DELIVERY_COLS) delete row[k];
    saved = await db.from("orders").upsert(row, { onConflict: "reference" }).select("id").single();
  }
  const order = saved.data;
  if (saved.error || !order) return NextResponse.json({ ok: false, error: "Payment received but the order could not be saved. Please contact us." }, { status: 500 });

  if (!firstTime) {
    return NextResponse.json({ ok: true, saved: true, orderId: order.id, orderNumber: orderNumber(order.id, body.reference), reference: body.reference, delivery: { provider, status: "known" } });
  }

  await db.from("order_items").delete().eq("order_id", order.id);
  await db.from("order_items").insert(
    lines.map((l) => ({ order_id: order.id, product_id: l.product.id, product_name: l.product.name, unit_price: l.product.price, quantity: l.qty })),
  );

  const booking: Promise<BookingResult> | null = autoBook
    ? bookChowdeck(forBooking(order.id)).then(async (b) => {
        await saveDeliveryColumns(db, body.reference, bookingColumns(b), b.ok ? { delivery_events: [{ status: String(b.delivery.status || "preparing"), at: new Date().toISOString(), source: "booking" }] } : {});
        if (!b.ok) console.error("[delivery] booking failed", body.reference, b.error);
        await alertOwner(order.id, b);
        return b;
      })
    : null;
  const quick = booking ? await Promise.race([booking, wait(12_000)]) : null;

  after(async () => {
    const b = booking ? await booking.catch(() => null) : null;
    try {
      const changes = await decrementStock(db, lines.map((l) => ({ id: l.product.id, qty: l.qty })));
      await sendLowStockAlerts(changes, { email: alertTo.alertEmail, phone: alertTo.alertPhone });
    } catch (e) {
      console.error("[order] stock update failed", e);
    }
    try {
      await db.from("carts").update({ recovered_at: new Date().toISOString() }).eq("email", body.customer.email.trim().toLowerCase()).is("recovered_at", null);
    } catch (e) {
      console.error("[order] cart recovery mark failed", e);
    }
    await sendOrderNotifications(info(order.id, trackingOf(b)), { email: alertTo.alertEmail, phone: alertTo.alertPhone }).catch((e) => console.error("[order] notify failed", e));
  });

  return NextResponse.json({
    ok: true, saved: true, orderId: order.id, orderNumber: orderNumber(order.id, body.reference), reference: body.reference,
    delivery: deliveryReply(provider, quick, !!booking),
  });
}

const wait = (ms: number) => new Promise<null>((r) => setTimeout(() => r(null), ms));
const trackingOf = (b: BookingResult | null | undefined) =>
  b && b.ok && typeof b.delivery.tracking_url === "string" && b.delivery.tracking_url ? b.delivery.tracking_url : null;

/** What the thank-you screen shows about delivery. */
function deliveryReply(provider: string, quick: BookingResult | null, booking: boolean) {
  if (provider !== "chowdeck") return { provider, status: "not_booked", trackingUrl: null };
  if (!booking) return { provider, status: "not_booked", trackingUrl: null };
  if (!quick) return { provider, status: "booking", trackingUrl: null };
  if (!quick.ok) return { provider, status: quick.code === "wallet_low" ? "wallet_low" : "booking_failed", trackingUrl: null };
  return { provider, status: String(quick.delivery.status || "preparing"), trackingUrl: trackingOf(quick) };
}
