import { NextResponse } from "next/server";
import { cleanLines, validEmail } from "@/lib/carts";
import { getSupabaseAdmin } from "@/lib/supabase";

// Saves the cart of a signed-in customer, or of a visitor who typed their email at checkout,
// so the hourly job can send one reminder if they don't finish. Silently does nothing without Supabase.
export async function POST(req: Request) {
  const db = getSupabaseAdmin();
  if (!db) return NextResponse.json({ ok: true, saved: false });
  let body: { email?: string; accessToken?: string; items?: unknown; name?: string };
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }

  let email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  let userId: string | null = null;
  if (body.accessToken) {
    const { data } = await db.auth.getUser(body.accessToken);
    if (data.user) { userId = data.user.id; email = (data.user.email || email).toLowerCase(); }
  }
  if (!validEmail(email)) return NextResponse.json({ ok: false, error: "email required" }, { status: 400 });

  const items = cleanLines(body.items);
  const { data: prev } = await db.from("carts").select("id,recovered_at").eq("email", email).maybeSingle();
  // A cart that was already paid for starts a fresh round (one new reminder allowed).
  const reset = prev?.recovered_at ? { reminded_at: null, recovered_at: null } : {};
  const { error } = await db.from("carts").upsert(
    { email, user_id: userId, customer_name: typeof body.name === "string" ? body.name.slice(0, 120) : null, items, updated_at: new Date().toISOString(), ...reset },
    { onConflict: "email" },
  );
  if (error) { console.error("[cart] save failed", error.message); return NextResponse.json({ ok: false }, { status: 500 }); }
  return NextResponse.json({ ok: true, saved: true });
}
