// Applying Chowdeck status changes to an order (webhook, admin "refresh", the customer's order page).
import type { SupabaseClient } from "@supabase/supabase-js";
import { getDelivery, type RelayDelivery } from "./chowdeck";
import { orderStatusFor } from "./delivery";
import { deliveryStage } from "./delivery-status";
import { sendEmail } from "./notify/email";
import { deliveryUpdateEmail, orderNumber } from "./notify/templates";

export const DELIVERY_ORDER_COLUMNS =
  "id,reference,email,customer_name,status,delivery_provider,delivery_status,tracking_url,chowdeck_reference,chowdeck_delivery_id,delivery_notified,delivery_events,delivery_updated_at";

type Row = {
  id: number; reference: string; email: string; customer_name: string | null; status: string;
  delivery_provider: string | null; delivery_status: string | null; tracking_url: string | null;
  chowdeck_reference: string | null; chowdeck_delivery_id: string | null; delivery_notified: string | null;
  delivery_events: unknown; delivery_updated_at: string | null;
};

/** Finds the order a Chowdeck delivery belongs to (we book with reference = the order's reference). */
export async function findOrderForDelivery(db: SupabaseClient, ref: { reference?: string | null; id?: string | number | null }): Promise<Row | null> {
  const r = ref.reference ? String(ref.reference) : "";
  if (r) {
    const a = await db.from("orders").select(DELIVERY_ORDER_COLUMNS).eq("chowdeck_reference", r).maybeSingle();
    if (a.data) return a.data as Row;
    const b = await db.from("orders").select(DELIVERY_ORDER_COLUMNS).eq("reference", r).maybeSingle();
    if (b.data) return b.data as Row;
  }
  if (ref.id !== undefined && ref.id !== null && ref.id !== "") {
    const c = await db.from("orders").select(DELIVERY_ORDER_COLUMNS).eq("chowdeck_delivery_id", String(ref.id)).maybeSingle();
    if (c.data) return c.data as Row;
  }
  return null;
}

/**
 * Saves a new delivery status on the order (idempotent: the same status twice changes nothing),
 * moves the order to shipped/delivered, and emails the customer once when the rider picks up
 * and once when it is delivered (if email is set up).
 */
export async function applyDeliveryStatus(db: SupabaseClient, order: Row, status: string, d: Partial<RelayDelivery> = {}, source = "webhook") {
  const at = new Date().toISOString();
  const tracking = typeof d.tracking_url === "string" && d.tracking_url ? d.tracking_url : order.tracking_url;
  const changed = status !== order.delivery_status || tracking !== order.tracking_url;
  const patch: Record<string, unknown> = { delivery_updated_at: at };
  if (changed) {
    const events = Array.isArray(order.delivery_events) ? order.delivery_events.slice(-30) : [];
    events.push({ status, at, source });
    Object.assign(patch, { delivery_status: status, tracking_url: tracking, delivery_events: events, delivery_error: null });
    if (d.id != null && !order.chowdeck_delivery_id) patch.chowdeck_delivery_id = String(d.id);
    if (d.reference && !order.chowdeck_reference) patch.chowdeck_reference = String(d.reference);
    const next = orderStatusFor(status, order.status);
    if (next) { patch.status = next; patch.updated_at = at; }
  }
  const stage = deliveryStage(status);
  const notifyStage = stage === "on_the_way" || stage === "delivered" ? stage : null;
  const already = String(order.delivery_notified || "").split(",").filter(Boolean);
  if (notifyStage && !already.includes(notifyStage)) patch.delivery_notified = [...already, notifyStage].join(",");

  const { error } = await db.from("orders").update(patch).eq("id", order.id);
  if (error) { console.error("[delivery] status update failed:", error.message); return { ok: false, error: error.message }; }

  if (notifyStage && !already.includes(notifyStage) && order.email) {
    const mail = deliveryUpdateEmail({ orderNumber: orderNumber(order.id, order.reference), reference: order.reference, customerName: order.customer_name ?? "", stage: notifyStage, trackingUrl: tracking });
    await sendEmail(order.email, mail.subject, mail.html, mail.text).catch((e) => console.error("[delivery] update email failed", e));
  }
  return { ok: true, changed, status, trackingUrl: tracking };
}

/** Asks Chowdeck for the latest status of an order's delivery and saves it. */
export async function refreshDeliveryFromChowdeck(db: SupabaseClient, order: Row, source = "refresh") {
  const ref = order.chowdeck_reference || order.reference;
  const d = await getDelivery(ref);
  if (!d?.status) return { ok: false as const, error: "Chowdeck did not return a status." };
  const r = await applyDeliveryStatus(db, order, String(d.status), d, source);
  return { ok: true as const, status: String(d.status), trackingUrl: r.trackingUrl ?? null, delivery: d };
}
