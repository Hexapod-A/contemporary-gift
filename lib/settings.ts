// Server-side readers for what the admin panel saves (settings + faqs tables in Supabase).
// Without Supabase, or when nothing is saved yet, lib/site.ts and data/faq.ts are used.
import { faqs as defaultFaqs, type Faq } from "@/data/faq";
import { site as defaults, type Site } from "./site";
import { mergePrivate, mergeSite, type PrivateSettings } from "./site-merge";
import { getSupabase, getSupabaseAdmin } from "./supabase";

export async function getSite(): Promise<Site> {
  const sb = getSupabase();
  if (!sb) return mergeSite(null, defaults);
  try {
    const { data } = await sb.from("settings").select("value").eq("key", "site").maybeSingle();
    return mergeSite(data?.value ?? null, defaults);
  } catch {
    return mergeSite(null, defaults);
  }
}

export async function getFaqs(): Promise<Faq[]> {
  const sb = getSupabase();
  if (!sb) return defaultFaqs;
  try {
    const { data, error } = await sb.from("faqs").select("question,answer,sort,id").order("sort").order("id");
    if (error || !data?.length) return defaultFaqs;
    return data.map((r) => ({ q: r.question, a: r.answer }));
  } catch {
    return defaultFaqs;
  }
}

/** Alert email/phone and low-stock default. Saved values win, then the env vars. */
export async function getPrivateSettings(): Promise<PrivateSettings> {
  const db = getSupabaseAdmin();
  let saved: unknown = null;
  if (db) {
    try { saved = (await db.from("settings").select("value").eq("key", "private").maybeSingle()).data?.value ?? null; } catch { /* use env */ }
  }
  const p = mergePrivate(saved);
  return {
    lowStockDefault: p.lowStockDefault,
    alertEmail: p.alertEmail || process.env.STORE_ALERT_EMAIL || "",
    alertPhone: p.alertPhone || process.env.STORE_ALERT_PHONE || "",
  };
}
