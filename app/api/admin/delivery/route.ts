import { NextResponse } from "next/server";
import { body, fail, orderFromRow, ORDER_SELECT, patchSetting, requireStaff } from "@/lib/admin/server";
import {
  cancelDelivery, ChowdeckError, chowdeckCreds, clearChowdeckCache, DEFAULT_CHOWDECK_BASE_URL, getRedeliveryFee, getVirtualAccount,
  getWalletBalance, getWalletHistory, hasChowdeckKey, maskKey, requestRedelivery, SECRETS_SETTING_KEY,
} from "@/lib/chowdeck";
import { bookChowdeck, bookingColumns, chowdeckBlocker, getDeliverySettings, maybeLowBalanceAlert, saveDeliveryColumns } from "@/lib/delivery";
import { mergeDelivery, pickupProblems } from "@/lib/delivery-settings";
import { canCancelDelivery, canRedeliver } from "@/lib/delivery-status";
import { applyDeliveryStatus, DELIVERY_ORDER_COLUMNS, refreshDeliveryFromChowdeck } from "@/lib/delivery-updates";
import { siteUrl } from "@/lib/notify/templates";
import { nairaToKobo } from "@/lib/admin/money";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const msg = (e: unknown) => (e instanceof ChowdeckError ? e.message : (e as Error)?.message || "Unknown error");

// GET: delivery settings + Chowdeck connection (where the key comes from, its last 4 characters,
// wallet balance, funding account, webhook URL). Admin only. The key itself is never sent back.
export async function GET(req: Request) {
  const ctx = await requireStaff(req, "settings");
  if (ctx instanceof NextResponse) return ctx;
  const settings = await getDeliverySettings();
  const creds = await chowdeckCreds(true);
  let wallet: { balanceKobo: number; low: boolean } | { error: string } | null = null;
  let account: Record<string, unknown> | null = null;
  let history: { at: string | null; reason: string; amountKobo: number; balanceKobo: number | null; category: string }[] = [];
  if (creds.key) {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    const [b, a, h] = await Promise.allSettled([getWalletBalance(), getVirtualAccount(), getWalletHistory(since)]);
    if (b.status === "fulfilled") {
      const bal = Number(b.value?.balance ?? 0);
      wallet = { balanceKobo: bal, low: bal < settings.lowBalanceAlert * 100 };
      if (wallet.low) await maybeLowBalanceAlert(bal).catch(() => false);
    } else wallet = { error: msg(b.reason) };
    account = a.status === "fulfilled" ? (a.value as Record<string, unknown>) : null;
    if (h.status === "fulfilled") {
      history = h.value
        .map((x) => ({ at: x.created_at ?? null, reason: x.reason ?? x.category ?? "", amountKobo: Number(x.difference ?? 0), balanceKobo: x.balance == null ? null : Number(x.balance), category: x.category ?? "" }))
        .sort((p, q) => String(q.at).localeCompare(String(p.at)))
        .slice(0, 15);
    }
  }
  return NextResponse.json({
    ok: true,
    settings,
    chowdeck: {
      keySet: Boolean(creds.key),
      keySource: creds.keySource,
      keyHint: maskKey(creds.key),
      webhookSecretSet: Boolean(creds.webhookSecret),
      secretSource: creds.secretSource,
      envKeySet: Boolean(process.env.CHOWDECK_API_KEY),
      baseUrl: process.env.CHOWDECK_BASE_URL || DEFAULT_CHOWDECK_BASE_URL,
      blocker: await chowdeckBlocker(settings),
      missing: pickupProblems(settings),
      wallet,
      account,
      history,
      webhookUrl: `${siteUrl() || new URL(req.url).origin}/api/chowdeck/webhook`,
    },
  });
}

// PUT { settings?: {...}, secrets?: { apiKey?: string | null, webhookSecret?: string | null } }. Admin only.
// secrets: a string saves it, "" or null removes the saved one (the env var then applies), missing = unchanged.
export async function PUT(req: Request) {
  const ctx = await requireStaff(req, "settings");
  if (ctx instanceof NextResponse) return ctx;
  const b = await body<{ settings?: Record<string, unknown>; secrets?: { apiKey?: string | null; webhookSecret?: string | null } }>(req);
  if (!b?.settings && !b?.secrets) return fail(400, "Nothing to save.");
  if (b.settings) {
    const err = await patchSetting(ctx.db, "delivery", mergeDelivery(b.settings));
    if (err) return fail(500, err);
  }
  if (b.secrets) {
    const patch: Record<string, string> = {};
    for (const k of ["apiKey", "webhookSecret"] as const) {
      if (!(k in b.secrets)) continue;
      const v = b.secrets[k];
      const clean = typeof v === "string" ? v.trim() : "";
      if (clean && (clean.length < 8 || clean.length > 400 || /\s/.test(clean))) return fail(400, k === "apiKey" ? "That API key doesn't look right. Copy it again from Chowdeck." : "That webhook secret doesn't look right.");
      patch[k] = clean;
    }
    const err = await patchSetting(ctx.db, SECRETS_SETTING_KEY, patch);
    if (err) return fail(500, err);
    clearChowdeckCache();
  }
  return NextResponse.json({ ok: true, settings: await getDeliverySettings() });
}

// POST { id, action: "book" | "refresh" | "cancel" | "redelivery_quote" | "redelivery", reason?, feeId? }
export async function POST(req: Request) {
  const ctx = await requireStaff(req, "orders");
  if (ctx instanceof NextResponse) return ctx;
  const b = await body<{ id?: number; action?: string; reason?: string; feeId?: string | number; apiKey?: string }>(req);
  if (b?.action === "test") {
    // Test connection: a harmless wallet-balance read, with the typed key (before saving) or the saved one.
    const admin = await requireStaff(req, "settings");
    if (admin instanceof NextResponse) return admin;
    const typed = typeof b.apiKey === "string" ? b.apiKey.trim() : "";
    if (!typed && !(await hasChowdeckKey())) return fail(400, "Enter the Chowdeck API key first.");
    try {
      const w = await getWalletBalance(typed || undefined);
      return NextResponse.json({ ok: true, message: `Connected to Chowdeck. Relay wallet balance: ₦${(Number(w?.balance ?? 0) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2 })}.`, balanceKobo: Number(w?.balance ?? 0) });
    } catch (e) {
      return fail(502, `Chowdeck said: ${msg(e)}`);
    }
  }
  if (!b?.id || !b.action) return fail(400, "Unknown action.");
  if (!(await hasChowdeckKey())) return fail(503, "Chowdeck isn't connected yet. Save the API key in Settings > Delivery (or add CHOWDECK_API_KEY in Vercel).");

  const { data: row, error } = await ctx.db.from("orders").select(`${DELIVERY_ORDER_COLUMNS},phone,address,delivery_lat,delivery_lng,delivery_note,chowdeck_fee_id,delivery_cost,order_items(quantity,unit_price)`).eq("id", b.id).maybeSingle();
  if (error) return fail(500, /column/i.test(error.message) ? "Run supabase/migrations/20261031_chowdeck_delivery.sql in Supabase first." : error.message);
  if (!row) return fail(404, "Order not found.");
  const o = row as unknown as Parameters<typeof applyDeliveryStatus>[1] & {
    phone: string | null; address: string | null; delivery_lat: number | null; delivery_lng: number | null; delivery_note: string | null;
    chowdeck_fee_id: string | null; delivery_cost: number | string | null; order_items?: { quantity: number; unit_price: number | string }[];
  };
  const ref = o.chowdeck_reference || o.reference;
  let message = "";

  try {
    switch (b.action) {
      case "book": {
        if (!["paid", "processing"].includes(o.status)) return fail(400, `This order is ${o.status}. Only paid orders can be sent with a rider.`);
        if (o.chowdeck_delivery_id && !["booking_failed", "wallet_low", "cancelled", "rejected", "not_booked"].includes(o.delivery_status ?? "")) return fail(400, "A rider is already booked for this order.");
        const subtotalKobo = (o.order_items ?? []).reduce((n, i) => n + nairaToKobo(i.unit_price) * i.quantity, 0);
        const r = await bookChowdeck({
          id: o.id, reference: o.reference, customerName: o.customer_name ?? "", phone: o.phone ?? "", email: o.email, address: o.address ?? "",
          lat: o.delivery_lat, lng: o.delivery_lng, note: o.delivery_note, subtotalKobo,
          ...(["booking_failed", "wallet_low", "booking"].includes(o.delivery_status ?? "") ? { feeId: o.chowdeck_fee_id, costKobo: o.delivery_cost == null ? null : nairaToKobo(o.delivery_cost) } : { feeId: null }),
        });
        const events = Array.isArray(o.delivery_events) ? o.delivery_events.slice(-30) : [];
        events.push({ status: r.ok ? String(r.delivery.status || "preparing") : r.code === "wallet_low" ? "wallet_low" : "booking_failed", at: new Date().toISOString(), source: `admin:${ctx.user.email ?? "staff"}` });
        await saveDeliveryColumns(ctx.db, o.reference, bookingColumns(r), { delivery_events: events });
        if (!r.ok) return fail(502, r.code === "wallet_low" ? r.error : `Chowdeck didn't book the rider: ${r.error}`);
        message = r.costKobo != null ? `Rider booked. ₦${(r.costKobo / 100).toLocaleString("en-NG")} taken from the Relay wallet.` : "Rider booked.";
        break;
      }
      case "refresh": {
        const r = await refreshDeliveryFromChowdeck(ctx.db, o, `admin:${ctx.user.email ?? "staff"}`);
        if (!r.ok) return fail(502, r.error);
        message = `Chowdeck says: ${r.status}.`;
        break;
      }
      case "cancel": {
        if (!canCancelDelivery(o.delivery_status)) return fail(400, "This delivery can't be cancelled now (the rider may already have the package).");
        const r = await cancelDelivery(ref, String(b.reason || "").trim() || "Cancelled by the store");
        await applyDeliveryStatus(ctx.db, o, String(r?.status || "cancelled"), {}, `admin-cancel:${ctx.user.email ?? "staff"}`);
        message = r?.refund_amount != null ? `Delivery cancelled. ₦${(Number(r.refund_amount) / 100).toLocaleString("en-NG")} refunded to the Relay wallet.` : "Delivery cancelled.";
        break;
      }
      case "redelivery_quote": {
        if (!canRedeliver(o.delivery_status)) return fail(400, "Redelivery is for a cancelled or failed delivery.");
        const q = await getRedeliveryFee(ref);
        return NextResponse.json({ ok: true, feeId: String(q.fee_id), amountKobo: Number(q.amount) });
      }
      case "redelivery": {
        if (!b.feeId) return fail(400, "Get the redelivery fee first.");
        await requestRedelivery(ref, b.feeId);
        await applyDeliveryStatus(ctx.db, o, "redelivery_requested", {}, `admin-redelivery:${ctx.user.email ?? "staff"}`);
        message = "Redelivery requested. The fee was taken from the Relay wallet.";
        break;
      }
      default:
        return fail(400, "Unknown action.");
    }
  } catch (e) {
    const m = msg(e);
    await ctx.db.from("orders").update({ delivery_error: m.slice(0, 500), delivery_updated_at: new Date().toISOString() }).eq("id", o.id);
    return fail(502, `Chowdeck: ${m}`);
  }

  const { data: fresh } = await ctx.db.from("orders").select(ORDER_SELECT).eq("id", o.id).single();
  return NextResponse.json({ ok: true, message, order: fresh ? orderFromRow(fresh as never) : null });
}
