import { site as defaults, type Site } from "./site";

// Fields the admin panel can change. Everything else stays as written in lib/site.ts.
export const EDITABLE_SITE_FIELDS = [
  "heroScript", "heroTitle", "sale1Script", "sale1Title", "sale2Script", "sale2Title",
  "phone", "phoneHref", "whatsapp", "whatsappLabel", "email", "address", "hours", "mapEmbed",
  "deliveryFee", "freeDeliveryFrom", "socials",
] as const;
export type EditableSite = Pick<Site, (typeof EDITABLE_SITE_FIELDS)[number]>;

/** lib/site.ts with the saved values laid over it. Unknown keys and wrong types are ignored. */
export function mergeSite(saved: unknown, base: Site = defaults): Site {
  const out: Site = { ...base, hours: [...base.hours], socials: { ...base.socials } };
  if (!saved || typeof saved !== "object") return out;
  const v = saved as Record<string, unknown>;
  for (const k of EDITABLE_SITE_FIELDS) {
    if (!(k in v)) continue;
    const val = v[k];
    if (k === "hours") { if (Array.isArray(val)) out.hours = val.map(String).filter((h) => h.trim()); continue; }
    if (k === "socials") {
      if (val && typeof val === "object") for (const [sk, sv] of Object.entries(val)) if (sk in out.socials && typeof sv === "string") (out.socials as Record<string, string>)[sk] = sv;
      continue;
    }
    if (k === "deliveryFee" || k === "freeDeliveryFrom") { const n = Number(val); if (Number.isFinite(n) && n >= 0) out[k] = n; continue; }
    if (typeof val === "string") (out as Record<string, unknown>)[k] = val;
  }
  return out;
}

/** Only the editable fields (what gets saved). */
export const pickEditable = (s: Site): EditableSite =>
  Object.fromEntries(EDITABLE_SITE_FIELDS.map((k) => [k, s[k]])) as EditableSite;

/** "0801 234 5678" / "+234 801..." -> "https://wa.me/2348012345678" (empty when not a number). */
export function whatsappLink(num: string): string {
  let d = num.replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0")) d = "234" + d.slice(1);
  return `https://wa.me/${d}`;
}
/** "0801 234 5678" -> "tel:+2348012345678" */
export function telLink(num: string): string {
  let d = num.replace(/[^\d+]/g, "");
  if (!d) return "";
  if (d.startsWith("0")) d = "+234" + d.slice(1);
  else if (d.startsWith("234")) d = "+" + d;
  return `tel:${d}`;
}

export type PrivateSettings = { lowStockDefault: number; alertEmail: string; alertPhone: string };
export function mergePrivate(saved: unknown): PrivateSettings {
  const v = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  const n = Number(v.lowStockDefault);
  return {
    lowStockDefault: Number.isFinite(n) && n >= 0 ? Math.floor(n) : 5,
    alertEmail: typeof v.alertEmail === "string" ? v.alertEmail : "",
    alertPhone: typeof v.alertPhone === "string" ? v.alertPhone : "",
  };
}
