import { after, NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";
import { toKobo } from "@/lib/format";
import { decrementStock, sendLowStockAlerts, sendOrderNotifications } from "@/lib/notify";
import { orderNumber, type OrderInfo } from "@/lib/notify/templates";
import { deliveryFor } from "@/lib/pricing";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getPrivateSettings, getSite } from "@/lib/settings";

// Called by the cart after the Paystack popup reports success.
// 1. Asks Paystack whether the payment really succeeded (secret key, server side only).
// 2. Recomputes the total from our own prices so a tampered cart can't underpay.
// 3. Saves the order and its items in Supabase.
// 4. After the reply is sent: takes the items off stock, emails/texts the customer,
//    emails the owner, sends low-stock alerts and marks a saved cart as recovered.
//    These only run the first time an order is confirmed, and can never fail the checkout.

type Body = {
  reference: string;
  items: { id: number; qty: number }[];
  customer: { name: string; email: string; phone: string; address: string };
  userId?: string | null;
};

export async function POST(req: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return NextResponse.json({ ok: false, error: "Payments are not configured." }, { status: 503 });

  const body = (await req.json()) as Body;
  if (!body?.reference || !Array.isArray(body.items) || !body.items.length) {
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
  const delivery = deliveryFor(subtotal, await getSite());
  const total = subtotal + delivery;
  if (tx.data.amount !== toKobo(total) || tx.data.currency !== "NGN") {
    return NextResponse.json({ ok: false, error: "Amount paid does not match the order total." }, { status: 409 });
  }

  const info = (id: number | null): OrderInfo => ({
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
  });

  const db = getSupabaseAdmin();
  if (!db) {
    // No database: still confirm to the customer and the owner (once per request).
    const alertTo = await getPrivateSettings();
    after(() => sendOrderNotifications(info(null), { email: alertTo.alertEmail, phone: alertTo.alertPhone }).catch((e) => console.error("[order] notify failed", e)));
    return NextResponse.json({ ok: true, saved: false, reference: body.reference });
  }

  const { data: existing } = await db.from("orders").select("id,status").eq("reference", body.reference).maybeSingle();
  const firstTime = existing?.status !== "paid";

  const { data: order, error } = await db
    .from("orders")
    .upsert(
      {
        reference: body.reference,
        user_id: body.userId ?? null,
        email: body.customer.email,
        customer_name: body.customer.name,
        phone: body.customer.phone,
        address: body.customer.address,
        amount: total,
        status: "paid",
        paid_at: tx.data.paid_at ?? new Date().toISOString(),
      },
      { onConflict: "reference" },
    )
    .select("id")
    .single();
  if (error || !order) return NextResponse.json({ ok: false, error: "Payment received but the order could not be saved. Please contact us." }, { status: 500 });

  const alertTo = await getPrivateSettings();
  if (firstTime) {
    await db.from("order_items").delete().eq("order_id", order.id);
    await db.from("order_items").insert(
      lines.map((l) => ({ order_id: order.id, product_id: l.product.id, product_name: l.product.name, unit_price: l.product.price, quantity: l.qty })),
    );
    after(async () => {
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
      await sendOrderNotifications(info(order.id), { email: alertTo.alertEmail, phone: alertTo.alertPhone }).catch((e) => console.error("[order] notify failed", e));
    });
  }

  return NextResponse.json({ ok: true, saved: true, orderId: order.id, orderNumber: orderNumber(order.id, body.reference), reference: body.reference });
}
