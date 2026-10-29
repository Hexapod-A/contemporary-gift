import { NextResponse } from "next/server";
import { cartTokenSecret, signCartToken } from "@/lib/cart-token";
import { cleanLines, isDue } from "@/lib/carts";
import { sendEmail } from "@/lib/notify/email";
import { abandonedCartEmail, siteUrl } from "@/lib/notify/templates";
import { getSupabaseAdmin } from "@/lib/supabase";

// Runs on the schedule in vercel.json: daily at 09:00 UTC (10 AM Lagos) on Vercel's free Hobby plan,
// which only allows daily cron jobs; change it to "0 * * * *" for hourly on Vercel Pro.
// Emails ONE reminder per saved cart that was last updated 1-25 hours ago (so a daily run misses
// none) and hasn't been paid for, with a link that refills the cart.
// Vercel sends "Authorization: Bearer <CRON_SECRET>" automatically when CRON_SECRET is set.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ ok: true, skipped: "Supabase not configured" });
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) return NextResponse.json({ ok: true, skipped: "email not configured" });
  const base = siteUrl();
  if (!base) return NextResponse.json({ ok: true, skipped: "NEXT_PUBLIC_SITE_URL not set" });

  const maxH = Number(process.env.ABANDONED_CART_MAX_HOURS || 25);
  const since = new Date(Date.now() - maxH * 3_600_000).toISOString();
  const { data: carts, error } = await db
    .from("carts")
    .select("id,email,customer_name,items,updated_at,reminded_at,recovered_at")
    .is("reminded_at", null)
    .is("recovered_at", null)
    .gte("updated_at", since)
    .limit(200);
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  let sent = 0;
  for (const cart of carts ?? []) {
    if (!isDue(cart)) continue;
    // Claim it first so two overlapping runs can't both email.
    const { data: claimed } = await db.from("carts").update({ reminded_at: new Date().toISOString() }).eq("id", cart.id).is("reminded_at", null).select("id");
    if (!claimed?.length) continue;
    const lines = cleanLines(cart.items).map((l) => ({ name: l.name, qty: l.qty, unitPrice: l.price }));
    const link = `${base}/cart?restore=${encodeURIComponent(signCartToken(cart.id, cartTokenSecret()))}`;
    const mail = abandonedCartEmail(cart.customer_name, lines, link);
    const r = await sendEmail(cart.email, mail.subject, mail.html);
    if (r.ok) sent++;
    else await db.from("carts").update({ reminded_at: null }).eq("id", cart.id); // try again next hour
  }
  return NextResponse.json({ ok: true, checked: carts?.length ?? 0, sent });
}
