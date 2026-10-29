import { NextResponse } from "next/server";
import { body, fail, refreshShop, requireStaff } from "@/lib/admin/server";
import { patchSetting } from "@/lib/admin/server";
import { faqs as defaultFaqs } from "@/data/faq";
import { EDITABLE_SITE_FIELDS, mergePrivate, mergeSite, pickEditable } from "@/lib/site-merge";
import type { AFaq } from "@/lib/admin/types";

export const dynamic = "force-dynamic";
// Settings fields only an admin may change (the rest is "content" that staff can edit too).
const ADMIN_FIELDS = ["deliveryFee", "freeDeliveryFrom"];

// Everything the Content and Settings pages show.
export async function GET(req: Request) {
  const ctx = await requireStaff(req, "content");
  if (ctx instanceof NextResponse) return ctx;
  const [s, f] = await Promise.all([
    ctx.db.from("settings").select("key,value"),
    ctx.db.from("faqs").select("id,question,answer,sort").order("sort").order("id"),
  ]);
  if (s.error) return fail(500, s.error.message.includes("settings") ? "Run supabase/migrations/20261029_admin.sql in Supabase first." : s.error.message);
  const row = (k: string) => s.data?.find((r) => r.key === k)?.value ?? null;
  const faqs: AFaq[] = f.data?.length ? f.data.map((r) => ({ q: r.question, a: r.answer })) : defaultFaqs;
  const priv = mergePrivate(row("private"));
  return NextResponse.json({
    ok: true,
    site: pickEditable(mergeSite(row("site"))),
    faqs,
    private: ctx.role === "admin" ? { ...priv, alertEmail: priv.alertEmail || process.env.STORE_ALERT_EMAIL || "", alertPhone: priv.alertPhone || process.env.STORE_ALERT_PHONE || "" } : null,
  });
}

// { site?: {...}, faqs?: [{q,a}], private?: {...} }
export async function PUT(req: Request) {
  const b = await body<{ site?: Record<string, unknown>; faqs?: AFaq[]; private?: Record<string, unknown> }>(req);
  if (!b) return fail(400, "Nothing to save.");
  const needsAdmin = !!b.private || (b.site && Object.keys(b.site).some((k) => ADMIN_FIELDS.includes(k)));
  const ctx = await requireStaff(req, needsAdmin ? "settings" : "content");
  if (ctx instanceof NextResponse) return ctx;
  if (b.site) {
    const clean = Object.fromEntries(Object.entries(b.site).filter(([k]) => (EDITABLE_SITE_FIELDS as readonly string[]).includes(k)));
    // Keep only values that pass the same checks the shop uses.
    const checked = pickEditable(mergeSite(clean));
    const patch = Object.fromEntries(Object.keys(clean).map((k) => [k, (checked as Record<string, unknown>)[k]]));
    const err = await patchSetting(ctx.db, "site", patch);
    if (err) return fail(500, err);
  }
  if (b.private) {
    const err = await patchSetting(ctx.db, "private", mergePrivate(b.private));
    if (err) return fail(500, err);
  }
  if (Array.isArray(b.faqs)) {
    const rows = b.faqs.filter((f) => f && String(f.q ?? "").trim() && String(f.a ?? "").trim())
      .map((f, i) => ({ question: String(f.q).trim(), answer: String(f.a).trim(), sort: i }));
    const del = await ctx.db.from("faqs").delete().gte("id", 0);
    if (del.error) return fail(500, del.error.message);
    if (rows.length) {
      const ins = await ctx.db.from("faqs").insert(rows);
      if (ins.error) return fail(500, ins.error.message);
    }
  }
  refreshShop();
  return NextResponse.json({ ok: true });
}
