import { NextResponse } from "next/server";
import { chowdeckCreds, getDelivery, verifyChowdeckSignature, type RelayDelivery } from "@/lib/chowdeck";
import { applyDeliveryStatus, findOrderForDelivery } from "@/lib/delivery-updates";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Chowdeck -> POST https://<your-site>/api/chowdeck/webhook
// Body: { category: "ORDER_PICKED_UP", description, payload: { reference, status, tracking_url, ... } }
// Signed with x-chowdeck-signature (hex HMAC-SHA256 of the raw body with the webhook secret, saved in
// Admin > Settings > Delivery or CHOWDECK_WEBHOOK_SECRET).
// Without a webhook secret the event is only used as a hint: the status is re-read from Chowdeck's
// API with our key before anything is saved, so a forged request can't change an order.
// Always answers 200 for events we can't use, so Chowdeck doesn't keep retrying them.

const CATEGORY_STATUS: Record<string, string> = {
  ORDER_CREATED: "preparing",
  ORDER_ASSIGNED: "preparing",
  ORDER_AWAITING_PICKUP: "awaiting_pickup",
  ORDER_PICKED_UP: "picked",
  ORDER_ARRIVED_AT_CUSTOMER_LOCATION: "arrived",
  ORDER_COMPLETE: "completed",
  ORDER_CANCELLED: "cancelled",
  ORDER_REJECTED: "rejected",
};

export async function GET() {
  const c = await chowdeckCreds();
  return NextResponse.json({ ok: true, endpoint: "chowdeck-webhook", accepts: "POST", signed: Boolean(c.webhookSecret), connected: Boolean(c.key) });
}

export async function POST(req: Request) {
  const raw = await req.text();
  const creds = await chowdeckCreds();
  const secret = creds.webhookSecret;
  const signature = req.headers.get("x-chowdeck-signature");
  const verified = secret ? verifyChowdeckSignature(raw, signature, secret) : false;
  if (secret && !verified) return NextResponse.json({ ok: false, error: "Invalid signature." }, { status: 401 });
  if (!secret && !creds.key) return NextResponse.json({ ok: false, error: "Chowdeck is not configured." }, { status: 503 });

  let evt: { category?: string; payload?: Record<string, unknown>; data?: Record<string, unknown> } = {};
  try { evt = JSON.parse(raw || "{}"); } catch { return NextResponse.json({ ok: false, error: "Body is not JSON." }, { status: 400 }); }
  const p = (evt.payload ?? evt.data ?? {}) as Record<string, unknown>;
  const reference = typeof p.reference === "string" ? p.reference : null;
  const id = (p.id as string | number | undefined) ?? null;
  if (!reference && id == null) return NextResponse.json({ ok: true, ignored: "no delivery reference" });

  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ ok: true, ignored: "no database" });
  const order = await findOrderForDelivery(db, { reference, id });
  if (!order) return NextResponse.json({ ok: true, ignored: "no matching order" });

  let status = typeof p.status === "string" && p.status ? p.status : CATEGORY_STATUS[String(evt.category || "").toUpperCase()] ?? "";
  let details: Partial<RelayDelivery> = { tracking_url: typeof p.tracking_url === "string" ? p.tracking_url : undefined, id: id ?? undefined, reference: reference ?? undefined };

  if (!verified) {
    // Unsigned: trust only what Chowdeck's API says.
    try {
      const d = await getDelivery(order.chowdeck_reference || order.reference);
      if (!d?.status) return NextResponse.json({ ok: true, ignored: "status not confirmed" });
      status = String(d.status);
      details = d;
    } catch (e) {
      console.error("[chowdeck webhook] could not confirm status", (e as Error).message);
      return NextResponse.json({ ok: false, error: "Could not confirm with Chowdeck." }, { status: 502 });
    }
  }
  if (!status) return NextResponse.json({ ok: true, ignored: "no status" });

  const r = await applyDeliveryStatus(db, order, status, details, verified ? `webhook:${evt.category ?? ""}` : "webhook(confirmed)");
  if (!r.ok) return NextResponse.json({ ok: false, error: "Could not save." }, { status: 500 });
  return NextResponse.json({ ok: true, status, changed: r.changed });
}
