// Server-only helpers for the /api/admin routes. Every route calls requireStaff() first:
// it reads the signed-in user's Supabase access token, looks up their profile and refuses
// anyone who is not an enabled admin (or staff, for the areas staff may use).
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase";
import { canOpenAdmin, canUseArea, isRole, type AdminArea, type Role } from "./roles";
import { nairaToKobo } from "./money";
import { orderNumber } from "@/lib/notify/templates";
import type { ACart, ADelivery, AOrder, AProduct } from "./types";
import { cleanLines } from "@/lib/carts";

export type StaffContext = { db: SupabaseClient; user: User; role: Role };

export const fail = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status });

export async function requireStaff(req: Request, area: AdminArea): Promise<StaffContext | NextResponse> {
  const db = getSupabaseAdmin();
  if (!db) return fail(503, "The admin panel needs Supabase. Add the Supabase keys in Vercel (see README).");
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return fail(401, "Please sign in.");
  const { data: auth, error } = await db.auth.getUser(token);
  if (error || !auth?.user) return fail(401, "Your session has expired. Please sign in again.");
  const { data: profile, error: pErr } = await db.from("profiles").select("role,disabled").eq("id", auth.user.id).maybeSingle();
  if (pErr) return fail(500, "Could not read profiles. Run supabase/migrations/20261029_admin.sql in Supabase.");
  if (!canOpenAdmin(profile)) return fail(403, "This account does not have admin access.");
  if (!canUseArea(profile, area)) return fail(403, "Only an admin can do this.");
  return { db, user: auth.user, role: isRole(profile!.role) ? profile!.role : "customer" };
}

/** Refresh the shop pages after a change in the admin panel. */
export function refreshShop() {
  try { revalidatePath("/", "layout"); } catch (e) { console.error("[admin] revalidate failed", e); }
}

type ProductRow = {
  id: number; slug: string; name: string; category_slug: string | null; price: number | string; old_price: number | string | null;
  image: string; rating: number | null; description: string | null; tags: string[] | null; stock: number | null;
  low_stock_threshold: number | null; active: boolean | null; created_at: string | null;
};
export const productFromRow = (r: ProductRow): AProduct => ({
  id: r.id, slug: r.slug, name: r.name, category: r.category_slug ?? "", priceKobo: nairaToKobo(r.price),
  oldPriceKobo: r.old_price == null ? null : nairaToKobo(r.old_price), image: r.image, rating: r.rating ?? 5,
  description: r.description ?? "", tags: r.tags ?? [], stock: r.stock ?? 0, lowStockThreshold: r.low_stock_threshold ?? 5,
  active: r.active ?? true, createdAt: r.created_at,
});

type OrderRow = {
  id: number; reference: string; email: string; customer_name: string | null; phone: string | null; address: string | null;
  amount: number | string; status: string; created_at: string; paid_at: string | null; user_id: string | null;
  order_items?: { product_name: string; quantity: number; unit_price: number | string }[];
  delivery_provider?: string | null; delivery_status?: string | null; delivery_fee?: number | string | null; delivery_cost?: number | string | null;
  chowdeck_fee_id?: string | null; chowdeck_delivery_id?: string | null; chowdeck_reference?: string | null; tracking_url?: string | null;
  delivery_error?: string | null; delivery_note?: string | null; delivery_lat?: number | null; delivery_lng?: number | null;
  delivery_updated_at?: string | null; delivery_events?: unknown;
};
const deliveryFromRow = (r: OrderRow): ADelivery | null =>
  r.delivery_provider === undefined ? null : {
    provider: r.delivery_provider ?? "flat", status: r.delivery_status ?? null,
    feeKobo: r.delivery_fee == null ? null : nairaToKobo(r.delivery_fee), costKobo: r.delivery_cost == null ? null : nairaToKobo(r.delivery_cost),
    feeId: r.chowdeck_fee_id ?? null, deliveryId: r.chowdeck_delivery_id ?? null, reference: r.chowdeck_reference ?? null,
    trackingUrl: r.tracking_url ?? null, error: r.delivery_error ?? null, note: r.delivery_note ?? null,
    lat: r.delivery_lat ?? null, lng: r.delivery_lng ?? null, updatedAt: r.delivery_updated_at ?? null,
    events: Array.isArray(r.delivery_events) ? (r.delivery_events as ADelivery["events"]) : [],
  };
export const orderFromRow = (r: OrderRow): AOrder => ({
  id: r.id, reference: r.reference, orderNumber: orderNumber(r.id, r.reference), email: r.email, customerName: r.customer_name ?? "",
  phone: r.phone ?? "", address: r.address ?? "", amountKobo: nairaToKobo(r.amount), status: r.status, createdAt: r.created_at,
  paidAt: r.paid_at, userId: r.user_id,
  items: (r.order_items ?? []).map((i) => ({ name: i.product_name, qty: i.quantity, unitPriceKobo: nairaToKobo(i.unit_price) })),
  delivery: deliveryFromRow(r),
});
export const ORDER_SELECT_BASIC = "id,reference,email,customer_name,phone,address,amount,status,created_at,paid_at,user_id,order_items(product_name,quantity,unit_price)";
export const ORDER_SELECT = ORDER_SELECT_BASIC +
  ",delivery_provider,delivery_status,delivery_fee,delivery_cost,chowdeck_fee_id,chowdeck_delivery_id,chowdeck_reference,tracking_url,delivery_error,delivery_note,delivery_lat,delivery_lng,delivery_updated_at,delivery_events";

/** Orders select that still works before the delivery migration is run. */
export async function selectOrders<T>(run: (select: string) => PromiseLike<{ data: T | null; error: { message: string } | null }>) {
  const r = await run(ORDER_SELECT);
  if (r.error && /delivery_|chowdeck_|tracking_url|column/i.test(r.error.message)) return run(ORDER_SELECT_BASIC);
  return r;
}

type CartRow = { id: string; email: string; customer_name: string | null; items: unknown; updated_at: string; reminded_at: string | null; recovered_at: string | null };
export const cartFromRow = (r: CartRow): ACart => {
  const lines = cleanLines(r.items).map((l) => ({ name: l.name, qty: l.qty, priceKobo: nairaToKobo(l.price) }));
  return {
    id: r.id, email: r.email, customerName: r.customer_name ?? "", lines, totalKobo: lines.reduce((n, l) => n + l.priceKobo * l.qty, 0),
    updatedAt: r.updated_at, remindedAt: r.reminded_at, recoveredAt: r.recovered_at,
  };
};

/** Reads a JSON body, or null. */
export async function body<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try { return (await req.json()) as T; } catch { return null; }
}

/** Merges a patch into one settings row. */
export async function patchSetting(db: SupabaseClient, key: string, patch: Record<string, unknown>) {
  const { data } = await db.from("settings").select("value").eq("key", key).maybeSingle();
  const value = { ...((data?.value as Record<string, unknown>) ?? {}), ...patch };
  const { error } = await db.from("settings").upsert({ key, value, updated_at: new Date().toISOString() });
  return error ? error.message : null;
}
