// Chowdeck Relay API client (server only — never import this from a "use client" file).
// Docs: https://chowdeck-api.readme.io/docs/getting-started-relay
// Auth: "Authorization: Bearer <CHOWDECK_API_KEY>". Amounts are in kobo.
// Flow: POST /relay/delivery/fee (quote) -> POST /relay/delivery (book with fee_id).
import { createHmac, timingSafeEqual } from "node:crypto";
import { getSupabaseAdmin } from "./supabase";

// Other calls use https://api.chowdeck.com; wallet calls use api.relay.chowdeck.com
// (override with CHOWDECK_RELAY_BASE_URL). Override the other-host calls with CHOWDECK_BASE_URL.
export const DEFAULT_CHOWDECK_BASE_URL = "https://api.chowdeck.com";

const baseUrl = () => (process.env.CHOWDECK_BASE_URL || DEFAULT_CHOWDECK_BASE_URL).trim().replace(/\/+$/, "");
export const DEFAULT_RELAY_BASE_URL = "https://api.relay.chowdeck.com";
const relayBaseUrl = () => (process.env.CHOWDECK_RELAY_BASE_URL || DEFAULT_RELAY_BASE_URL).trim().replace(/\/+$/, "");

// ---------- credentials ----------
// Order: the key saved in Admin > Settings > Delivery (Supabase settings row "chowdeck_secrets",
// readable only with the service role) -> the CHOWDECK_API_KEY env var -> none (flat delivery fee).
// The same for the webhook secret (CHOWDECK_WEBHOOK_SECRET).

export type ChowdeckCreds = { key: string; keySource: "admin" | "env" | null; webhookSecret: string; secretSource: "admin" | "env" | null };
export const SECRETS_SETTING_KEY = "chowdeck_secrets";
let cache: { at: number; creds: ChowdeckCreds } | null = null;

export async function chowdeckCreds(fresh = false): Promise<ChowdeckCreds> {
  if (!fresh && cache && Date.now() - cache.at < 30_000) return cache.creds;
  let saved: { apiKey?: unknown; webhookSecret?: unknown } = {};
  const db = getSupabaseAdmin();
  if (db) {
    try {
      const { data } = await db.from("settings").select("value").eq("key", SECRETS_SETTING_KEY).maybeSingle();
      if (data?.value && typeof data.value === "object") saved = data.value as typeof saved;
    } catch { /* fall back to env */ }
  }
  const sKey = typeof saved.apiKey === "string" ? saved.apiKey.trim() : "";
  const sSecret = typeof saved.webhookSecret === "string" ? saved.webhookSecret.trim() : "";
  const eKey = (process.env.CHOWDECK_API_KEY || "").trim();
  const eSecret = (process.env.CHOWDECK_WEBHOOK_SECRET || "").trim();
  const creds: ChowdeckCreds = {
    key: sKey || eKey, keySource: sKey ? "admin" : eKey ? "env" : null,
    webhookSecret: sSecret || eSecret, secretSource: sSecret ? "admin" : eSecret ? "env" : null,
  };
  cache = { at: Date.now(), creds };
  return creds;
}
export const clearChowdeckCache = () => { cache = null; };
export const hasChowdeckKey = async () => Boolean((await chowdeckCreds()).key);
/** "••••1a2b" — never the key itself. */
export const maskKey = (k: string) => (k ? `••••${k.slice(-4)}` : "");

export class ChowdeckError extends Error {
  status: number;
  /** True when we never got an answer (network error / timeout): the action may or may not have happened. */
  unknown: boolean;
  constructor(message: string, status = 0, unknown = false) {
    super(message);
    this.name = "ChowdeckError";
    this.status = status;
    this.unknown = unknown;
  }
}

type Envelope<T> = { status?: string; message?: string; data?: T };

async function call<T>(method: "GET" | "POST", path: string, body?: unknown, opts: { key?: string; timeoutMs?: number; baseUrl?: string } = {}): Promise<T> {
  const key = opts.key || (await chowdeckCreds()).key;
  if (!key) throw new ChowdeckError("Chowdeck is not connected (no API key saved in Admin > Settings or CHOWDECK_API_KEY).", 0);
  const timeoutMs = opts.timeoutMs ?? 15_000;
  let res: Response;
  try {
    res = await fetch((opts.baseUrl ?? baseUrl()) + path, {
      method,
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    throw new ChowdeckError(`Could not reach Chowdeck (${(e as Error).name === "TimeoutError" ? "timed out" : (e as Error).message}).`, 0, true);
  }
  const text = await res.text();
  let json: Envelope<T> = {};
  try { json = text ? JSON.parse(text) : {}; } catch { /* not JSON */ }
  if (!res.ok || json.status === "failed" || json.status === "error") {
    const msg = json.message || (res.status === 401 ? "Chowdeck rejected the API key." : `Chowdeck answered ${res.status}.`);
    throw new ChowdeckError(msg, res.status || 400, res.status >= 500);
  }
  return (json.data ?? (json as unknown)) as T;
}

export type LatLng = { latitude: number; longitude: number };
export type Place = { coords?: LatLng | null; address?: string | null };

export type FeeQuote = { id: number | string; total_amount: number; delivery_amount?: number; service_amount?: number; safety_fee?: number };

function placeFields(side: "source" | "destination", p: Place) {
  if (p.coords && Number.isFinite(p.coords.latitude) && Number.isFinite(p.coords.longitude)) {
    return { [`${side}_address`]: { latitude: p.coords.latitude, longitude: p.coords.longitude } };
  }
  if (p.address && p.address.trim()) return { [`${side}_address_string`]: p.address.trim() };
  throw new ChowdeckError(`The ${side === "source" ? "pickup" : "delivery"} address is missing.`, 400);
}

/** Step 1: a fee quote. Save `id` and pass it as fee_id when booking. Quotes expire (no TTL documented). */
export function getDeliveryFee(source: Place, destination: Place, estimatedOrderAmountKobo?: number) {
  return call<FeeQuote>("POST", "/relay/delivery/fee", {
    ...placeFields("source", source),
    ...placeFields("destination", destination),
    ...(estimatedOrderAmountKobo ? { estimated_order_amount: Math.round(estimatedOrderAmountKobo) } : {}),
  });
}

export type Contact = { name: string; phone: string; email?: string; country_code?: string };
export type CreateDeliveryInput = {
  fee_id: number | string;
  reference: string;
  item_type: string;
  source_contact: Contact;
  destination_contact: Contact;
  estimated_order_amount?: number;
  customer_delivery_note?: string;
  user_action?: "sending" | "receiving";
};
export type RelayDelivery = {
  id?: number | string; reference?: string; status?: string; delivery_price?: number; tracking_url?: string | null;
  made_payment?: boolean; delivery_pin?: number; driver?: Record<string, unknown> | null; [k: string]: unknown;
};

/** Step 2: book the rider. The fee is taken from the Relay wallet. */
export function createDelivery(input: CreateDeliveryInput) {
  return call<RelayDelivery>("POST", "/relay/delivery", {
    user_action: "sending",
    ...input,
    fee_id: typeof input.fee_id === "string" && /^\d+$/.test(input.fee_id) ? Number(input.fee_id) : input.fee_id,
  });
}

export const getDelivery = (reference: string) => call<RelayDelivery>("GET", `/relay/delivery/${encodeURIComponent(reference)}`);

export const cancelDelivery = (reference: string, reason: string) =>
  call<{ id?: number; reference?: string; status?: string; refund_amount?: number; currency?: string }>(
    "POST", `/relay/delivery/${encodeURIComponent(reference)}/cancel`, { reason: reason || "Cancelled by the store" });

export const getRedeliveryFee = (reference: string) =>
  call<{ reference?: string; fee_id: number | string; amount: number; currency?: string }>("POST", "/relay/redelivery/fee", { reference });

export const requestRedelivery = (reference: string, feeId: number | string) =>
  call<{ id?: number; reference?: string; redelivery_amount?: number; currency?: string }>("POST", "/relay/redelivery", {
    reference, fee_id: typeof feeId === "string" && /^\d+$/.test(feeId) ? Number(feeId) : feeId,
  });

/** Harmless call used by "Test connection". Pass a key to test one before saving it. */
export const getWalletBalance = (key?: string) => call<{ balance: number }>("GET", "/relay/wallet/balance", undefined, { key, baseUrl: relayBaseUrl() });
export type WalletTxn = { id?: number; reason?: string; balance?: number; difference?: number; category?: string; currency?: string; created_at?: string };
/** Wallet transactions (kobo; difference is negative for deductions). Dates are ISO (YYYY-MM-DD). */
export function getWalletHistory(startDate?: string, endDate?: string) {
  const q = new URLSearchParams();
  if (startDate) q.set("start_date", startDate);
  if (endDate) q.set("end_date", endDate);
  return call<{ history?: WalletTxn[] } | WalletTxn[]>("GET", `/relay/wallet/history${q.size ? `?${q}` : ""}`, undefined, { baseUrl: relayBaseUrl() }).then((r) => (Array.isArray(r) ? r : r?.history ?? []));
}

export const getVirtualAccount = () =>
  call<{ account_name?: string; account_number?: string; bank_name?: string; bank_code?: string }>("GET", "/relay/wallet/virtual-account", undefined, { baseUrl: relayBaseUrl() });

/** True when Chowdeck says the fee id can no longer be used. */
export const isExpiredFeeError = (e: unknown) => e instanceof ChowdeckError && /expired/i.test(e.message);

/**
 * Webhooks carry `x-chowdeck-signature` = hex HMAC-SHA256 of the raw body with your webhook secret.
 */
export function verifyChowdeckSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const computed = createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(computed, "utf8");
  const b = Buffer.from(signature.trim().toLowerCase(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
