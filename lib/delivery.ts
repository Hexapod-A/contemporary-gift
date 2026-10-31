// Delivery fees and rider booking (server only).
//
// Checkout: quoteDelivery() asks Chowdeck Relay for a live fee from the store's pickup point to the
// customer's address and returns a signed quote token. The Paystack verify route only trusts the fee
// inside a valid token, so a customer can't change it. With no CHOWDECK_API_KEY, Chowdeck switched
// off in Admin > Settings, or a Chowdeck error, the flat fee from Settings is used (shown as an estimate).
//
// After payment: bookOrderDelivery() books the rider with the quote's fee id (re-quoting once if the
// quote expired). A failure never loses the order: it is saved as delivery_status "booking_failed",
// the owner is emailed, and Admin > Orders has a "Retry booking" button.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ChowdeckError, createDelivery, getDelivery, getDeliveryFee, getWalletBalance, hasChowdeckKey, isExpiredFeeError,
  type Place, type RelayDelivery,
} from "./chowdeck";
import { DEFAULT_DELIVERY, hasPickup, mergeDelivery, type DeliverySettings } from "./delivery-settings";
import { deliveryStage } from "./delivery-status";
import type { Site } from "./site";
import { getSite } from "./settings";
import { getSupabaseAdmin } from "./supabase";

// ---------- settings ----------

/** Admin settings (row "delivery") over env defaults over lib/site.ts. */
export async function getDeliverySettings(site?: Site): Promise<DeliverySettings> {
  const s = site ?? (await getSite());
  const envLat = process.env.CHOWDECK_PICKUP_LAT, envLng = process.env.CHOWDECK_PICKUP_LNG;
  const base = mergeDelivery({
    pickupAddress: process.env.CHOWDECK_PICKUP_ADDRESS || (s.address ? `${s.address}, Nigeria` : ""),
    pickupLat: envLat ?? null,
    pickupLng: envLng ?? null,
    pickupName: process.env.CHOWDECK_PICKUP_NAME || s.name,
    pickupPhone: process.env.CHOWDECK_PICKUP_PHONE || s.phone || "",
    pickupEmail: process.env.CHOWDECK_PICKUP_EMAIL || s.email || "",
    itemType: process.env.CHOWDECK_ITEM_TYPE || DEFAULT_DELIVERY.itemType,
  });
  const db = getSupabaseAdmin();
  if (!db) return base;
  try {
    const { data } = await db.from("settings").select("value").eq("key", "delivery").maybeSingle();
    return mergeDelivery(data?.value ?? null, base);
  } catch {
    return base;
  }
}

export const pickupPlace = (d: DeliverySettings): Place =>
  d.pickupLat !== null && d.pickupLng !== null
    ? { coords: { latitude: d.pickupLat, longitude: d.pickupLng } }
    : { address: d.pickupAddress };

export const isFreeDelivery = (subtotalNaira: number, site: Pick<Site, "freeDeliveryFrom">) =>
  subtotalNaira > 0 && subtotalNaira >= site.freeDeliveryFrom;

/** Why Chowdeck isn't used right now (null = it is ready). */
export async function chowdeckBlocker(d: DeliverySettings): Promise<string | null> {
  if (!(await hasChowdeckKey())) return "no_key";
  if (!d.chowdeckEnabled) return "disabled";
  if (!hasPickup(d)) return "no_pickup";
  return null;
}

// ---------- signed quote tokens ----------

export type QuoteClaims = {
  v: 1;
  /** chowdeck = live Chowdeck fee; flat = the flat fee from Settings. */
  p: "chowdeck" | "flat";
  /** Chowdeck fee id (null for flat). */
  fid: string | null;
  /** What the customer pays for delivery, in kobo (0 when free). */
  ck: number;
  /** What Chowdeck charges the store, in kobo (null for flat). */
  cc: number | null;
  /** Cart subtotal in kobo the quote was made for. */
  sk: number;
  /** Hash of the delivery address. */
  ah: string;
  lat: number | null;
  lng: number | null;
  /** Issued at (ms). */
  iat: number;
  /** Show-until (ms); after this the checkout re-quotes before opening payment. */
  exp: number;
};

const quoteSecret = () =>
  process.env.DELIVERY_QUOTE_SECRET || process.env.CHOWDECK_API_KEY || process.env.PAYSTACK_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.CRON_SECRET || "contemporary-gift-dev-only";
const hmac = (s: string) => createHmac("sha256", "cg-delivery-quote:" + quoteSecret()).update(s).digest("base64url");

export const normalizeAddress = (a: string) => a.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const addressHash = (a: string) => createHash("sha256").update(normalizeAddress(a)).digest("base64url").slice(0, 22);

export function signQuote(c: QuoteClaims): string {
  const body = Buffer.from(JSON.stringify(c)).toString("base64url");
  return `${body}.${hmac(body)}`;
}

/** How long after it was issued a quote is still accepted when the payment comes back (bank transfers can be slow). */
export const PAYMENT_GRACE_MS = 24 * 3_600_000;

export type QuoteCheck = { ok: true; claims: QuoteClaims } | { ok: false; error: string };

export function readQuote(token: unknown, expect: { subtotalKobo: number; address: string }, now = Date.now(), maxAgeMs = PAYMENT_GRACE_MS): QuoteCheck {
  if (typeof token !== "string" || !token.includes(".")) return { ok: false, error: "missing" };
  const [body, sig] = token.split(".");
  const want = hmac(body);
  if (!sig || sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return { ok: false, error: "bad_signature" };
  let c: QuoteClaims;
  try { c = JSON.parse(Buffer.from(body, "base64url").toString("utf8")); } catch { return { ok: false, error: "bad_token" }; }
  if (c.v !== 1) return { ok: false, error: "bad_token" };
  if (c.sk !== expect.subtotalKobo) return { ok: false, error: "cart_changed" };
  if (c.ah !== addressHash(expect.address)) return { ok: false, error: "address_changed" };
  if (now - c.iat > maxAgeMs) return { ok: false, error: "expired" };
  return { ok: true, claims: c };
}

// ---------- quoting ----------

export type QuoteResult = {
  ok: true;
  provider: "chowdeck" | "flat";
  /** What the customer pays for delivery (Naira). */
  fee: number;
  free: boolean;
  /** True when this is the flat fee (an estimate), not a live Chowdeck price. */
  estimate: boolean;
  /** One line for the customer, e.g. why the flat fee is used. */
  notice: string | null;
  /** Machine reason for the flat fee: no_key | disabled | no_pickup | chowdeck_error | null. */
  reason: string | null;
  token: string;
  expiresAt: string;
};

export async function quoteDelivery(input: { subtotalKobo: number; address: string; lat?: number | null; lng?: number | null }, now = Date.now()): Promise<QuoteResult> {
  const site = await getSite();
  const d = await getDeliverySettings(site);
  const free = isFreeDelivery(input.subtotalKobo / 100, site);
  const lat = Number.isFinite(input.lat as number) ? Number(input.lat) : null;
  const lng = Number.isFinite(input.lng as number) ? Number(input.lng) : null;
  const ah = addressHash(input.address);

  const flat = (reason: string, notice: string | null): QuoteResult => {
    const ck = free ? 0 : Math.round(site.deliveryFee * 100);
    const claims: QuoteClaims = { v: 1, p: "flat", fid: null, ck, cc: null, sk: input.subtotalKobo, ah, lat, lng, iat: now, exp: now + PAYMENT_GRACE_MS };
    return { ok: true, provider: "flat", fee: ck / 100, free, estimate: !free, notice, reason, token: signQuote(claims), expiresAt: new Date(claims.exp).toISOString() };
  };

  const blocker = await chowdeckBlocker(d);
  if (blocker) return flat(blocker, free ? null : "Delivery fee estimate. We'll confirm delivery with you after your order.");

  try {
    const q = await getDeliveryFee(pickupPlace(d), lat !== null && lng !== null ? { coords: { latitude: lat, longitude: lng } } : { address: input.address }, input.subtotalKobo);
    const cost = Math.round(Number(q.total_amount));
    if (!Number.isFinite(cost) || cost < 0 || q.id === undefined || q.id === null) throw new ChowdeckError("Chowdeck returned an unexpected quote.", 502);
    const ck = free ? 0 : cost;
    const claims: QuoteClaims = { v: 1, p: "chowdeck", fid: String(q.id), ck, cc: cost, sk: input.subtotalKobo, ah, lat, lng, iat: now, exp: now + d.quoteMinutes * 60_000 };
    return { ok: true, provider: "chowdeck", fee: ck / 100, free, estimate: false, notice: null, reason: null, token: signQuote(claims), expiresAt: new Date(claims.exp).toISOString() };
  } catch (e) {
    const msg = e instanceof ChowdeckError ? e.message : "Chowdeck could not be reached";
    console.error("[delivery] chowdeck quote failed:", msg);
    const coverage = e instanceof ChowdeckError && e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 403;
    return flat("chowdeck_error", coverage
      ? `We couldn't get a live rider price for this address (${msg.replace(/\.$/, "")}). Check the address, or continue with the estimated fee and we'll arrange delivery with you.`
      : "Live delivery pricing is unavailable right now, so this is an estimated fee. We'll arrange delivery with you after your order.");
  }
}

// ---------- booking ----------

export type OrderForBooking = {
  id: number | null;
  reference: string;
  customerName: string;
  phone: string;
  email: string;
  address: string;
  lat: number | null;
  lng: number | null;
  note?: string | null;
  subtotalKobo: number;
  feeId: string | null;
  /** Chowdeck's price for feeId (kobo), when known — used for the wallet check. */
  costKobo?: number | null;
};

export type BookingResult =
  | { ok: true; delivery: RelayDelivery; feeId: string; costKobo: number | null; walletAfterKobo: number | null }
  | { ok: false; error: string; code?: "wallet_low" | "error"; walletKobo?: number | null; costKobo?: number | null };

const toPhone = (p: string) => p.replace(/[^\d+]/g, "");

/** Books the Chowdeck rider for a paid order. Never throws. */
export async function bookChowdeck(o: OrderForBooking, opts: { requote?: boolean } = {}): Promise<BookingResult> {
  try {
    if (!(await hasChowdeckKey())) return { ok: false, error: "Chowdeck is not connected (save the API key in Admin > Settings > Delivery, or add CHOWDECK_API_KEY in Vercel)." };
    const d = await getDeliverySettings();
    if (!hasPickup(d)) return { ok: false, error: "Set the store pickup address in Admin > Settings > Delivery." };
    if (!d.pickupPhone) return { ok: false, error: "Set the pickup phone number in Admin > Settings > Delivery." };
    if (!o.phone) return { ok: false, error: "The order has no customer phone number." };

    // Already booked earlier (e.g. a timeout after Chowdeck accepted it)? Use that one.
    const existing = await getDelivery(o.reference).catch(() => null);
    if (existing && (existing.reference || existing.id) && existing.status) return { ok: true, delivery: existing, feeId: o.feeId ?? "", costKobo: num(existing.delivery_price), walletAfterKobo: null };

    const destination: Place = o.lat !== null && o.lng !== null ? { coords: { latitude: o.lat, longitude: o.lng } } : { address: o.address };
    let feeId = opts.requote ? null : o.feeId;
    let cost: number | null = opts.requote ? null : o.costKobo ?? null;
    const requote = async () => {
      const q = await getDeliveryFee(pickupPlace(d), destination, o.subtotalKobo);
      feeId = String(q.id);
      cost = num(q.total_amount);
    };
    if (!feeId) await requote();

    // Chowdeck takes the fee from the Relay wallet: check it covers this delivery first (as the docs advise).
    let wallet: number | null = null;
    try { wallet = num((await getWalletBalance())?.balance); } catch { /* unknown: let Chowdeck decide */ }
    if (wallet !== null && cost !== null && wallet < cost) {
      return { ok: false, code: "wallet_low", walletKobo: wallet, costKobo: cost,
        error: `Relay wallet balance is ${nairaText(wallet)}, below this delivery's ${nairaText(cost)} fee. Top up the wallet, then press Retry booking.` };
    }

    const send = () => createDelivery({
      fee_id: feeId!,
      reference: o.reference,
      item_type: d.itemType || "groceries",
      user_action: "sending",
      source_contact: { name: d.pickupName || "Store", phone: toPhone(d.pickupPhone), ...(d.pickupEmail ? { email: d.pickupEmail } : {}), country_code: "NG" },
      destination_contact: { name: o.customerName || "Customer", phone: toPhone(o.phone), ...(o.email ? { email: o.email } : {}), country_code: "NG" },
      estimated_order_amount: o.subtotalKobo,
      ...(o.note ? { customer_delivery_note: o.note.slice(0, 500) } : {}),
    });

    let delivery: RelayDelivery;
    try {
      delivery = await send();
    } catch (e) {
      if (isExpiredFeeError(e)) {
        await requote();
        delivery = await send();
      } else if (e instanceof ChowdeckError && e.unknown) {
        // No answer: it may have been created. Look before reporting a failure.
        const again = await getDelivery(o.reference).catch(() => null);
        if (again && again.status) delivery = again;
        else throw e;
      } else {
        throw e;
      }
    }
    const paid = num(delivery.delivery_price) ?? cost;
    return { ok: true, delivery, feeId: feeId!, costKobo: paid, walletAfterKobo: wallet !== null && paid !== null ? wallet - paid : null };
  } catch (e) {
    const msg = e instanceof ChowdeckError ? e.message : (e as Error)?.message || "Unknown error";
    const low = /insufficient|balance|fund/i.test(msg);
    return { ok: false, error: low ? `${msg} Top up the Relay wallet, then press Retry booking.` : msg, code: low ? "wallet_low" : "error" };
  }
}

const nairaText = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

// ---------- saving to the order ----------

export type DeliveryColumns = {
  delivery_provider?: string | null;
  delivery_status?: string | null;
  delivery_fee?: number | null;
  delivery_cost?: number | null;
  chowdeck_fee_id?: string | null;
  chowdeck_delivery_id?: string | null;
  chowdeck_reference?: string | null;
  tracking_url?: string | null;
  delivery_error?: string | null;
  delivery_updated_at?: string | null;
};

/** Order columns after a booking attempt. */
export function bookingColumns(r: BookingResult): DeliveryColumns {
  const at = new Date().toISOString();
  if (!r.ok) return { delivery_provider: "chowdeck", delivery_status: r.code === "wallet_low" ? "wallet_low" : "booking_failed", delivery_error: r.error.slice(0, 500), delivery_updated_at: at };
  const dl = r.delivery;
  return {
    delivery_provider: "chowdeck",
    delivery_status: String(dl.status || "preparing"),
    chowdeck_fee_id: r.feeId || null,
    chowdeck_delivery_id: dl.id != null ? String(dl.id) : null,
    chowdeck_reference: dl.reference ? String(dl.reference) : null,
    tracking_url: typeof dl.tracking_url === "string" && dl.tracking_url ? dl.tracking_url : null,
    delivery_cost: r.costKobo != null ? r.costKobo / 100 : null,
    delivery_error: null,
    delivery_updated_at: at,
  };
}

/** Saves delivery columns; if the migration hasn't been run yet, logs instead of failing. */
export async function saveDeliveryColumns(db: SupabaseClient, reference: string, cols: DeliveryColumns, extra: Record<string, unknown> = {}) {
  const { error } = await db.from("orders").update({ ...cols, ...extra }).eq("reference", reference);
  if (error) console.error("[delivery] could not save delivery columns (run supabase/migrations/20261031_chowdeck_delivery.sql):", error.message);
  return error?.message ?? null;
}

/** Order status that follows from a delivery status (null = leave it). */
export function orderStatusFor(deliveryStatus: string, current: string): string | null {
  const s = deliveryStage(deliveryStatus);
  if (s === "delivered" && current !== "delivered" && current !== "refunded") return "delivered";
  if ((s === "on_the_way" || s === "arrived") && ["paid", "processing"].includes(current)) return "shipped";
  return null;
}

// ---------- owner alerts ----------

/**
 * After a booking: emails the owner when it failed (with the reason), and when the Relay wallet has
 * dropped under the low-balance level (at most once every 12 hours). Never throws.
 */
export async function alertAfterBooking(r: BookingResult, order: { id: number | null; reference: string; customerName: string; address: string }) {
  try {
    const [{ sendEmail }, t, { getPrivateSettings }] = await Promise.all([import("./notify/email"), import("./notify/templates"), import("./settings")]);
    const to = (await getPrivateSettings()).alertEmail || process.env.STORE_ALERT_EMAIL;
    const base = t.siteUrl();
    if (!r.ok) {
      const mail = t.deliveryFailedAlertEmail({
        orderNumber: t.orderNumber(order.id, order.reference), reference: order.reference, customerName: order.customerName, address: order.address,
        error: r.error, adminUrl: base ? `${base}/admin/orders${order.id ? `?open=${order.id}` : ""}` : "",
      });
      await sendEmail(to, mail.subject, mail.html);
    }
    const wallet = r.ok ? r.walletAfterKobo : r.code === "wallet_low" ? r.walletKobo ?? null : null;
    if (wallet !== null && wallet !== undefined) await maybeLowBalanceAlert(wallet);
  } catch (e) {
    console.error("[delivery] owner alert failed", e);
  }
}

/** Emails the owner if the wallet is under the low-balance level (throttled to once per 12h). */
export async function maybeLowBalanceAlert(walletKobo: number) {
  const d = await getDeliverySettings();
  if (!d.lowBalanceEmail || walletKobo >= d.lowBalanceAlert * 100) return false;
  const db = getSupabaseAdmin();
  if (db) {
    const { data } = await db.from("settings").select("value").eq("key", "chowdeck_alerts").maybeSingle();
    const last = Number((data?.value as { lowBalanceAt?: number } | null)?.lowBalanceAt ?? 0);
    if (Date.now() - last < 12 * 3_600_000) return false;
    await db.from("settings").upsert({ key: "chowdeck_alerts", value: { lowBalanceAt: Date.now() }, updated_at: new Date().toISOString() });
  }
  const [{ sendEmail }, t, { getPrivateSettings }, { getVirtualAccount }] = await Promise.all([import("./notify/email"), import("./notify/templates"), import("./settings"), import("./chowdeck")]);
  const acct = await getVirtualAccount().catch(() => null);
  const mail = t.lowWalletEmail({ balanceKobo: walletKobo, thresholdNaira: d.lowBalanceAlert, account: acct, adminUrl: t.siteUrl() ? `${t.siteUrl()}/admin/settings` : "" });
  await sendEmail((await getPrivateSettings()).alertEmail || process.env.STORE_ALERT_EMAIL, mail.subject, mail.html);
  return true;
}
