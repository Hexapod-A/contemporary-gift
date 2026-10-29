// Money helpers for the admin panel. Prices are typed in Naira and handled as whole kobo
// (integers) so ₦2,916.67 never turns into 2916.6699999. The database column stays
// numeric(12,2) Naira, which holds every kobo exactly.

/** "₦2,916.67", "2916.67", "2,000" or 2000 -> kobo (291667, 200000). null when not a valid price. */
export function parseNairaToKobo(input: string | number | null | undefined): number | null {
  if (input == null) return null;
  if (typeof input === "number") return Number.isFinite(input) && input >= 0 ? Math.round(input * 100) : null;
  const s = input.replace(/[₦,\s]/g, "").replace(/^NGN/i, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return Number(whole) * 100 + Number((frac + "00").slice(0, 2));
}

/** kobo -> Naira number for the database column (291667 -> 2916.67). */
export const koboToNaira = (kobo: number) => Math.round(kobo) / 100;

/** Naira number from the database -> kobo (2916.67 -> 291667). */
export const nairaToKobo = (naira: number | string | null | undefined) => Math.round(Number(naira ?? 0) * 100);

/** kobo -> "₦2,916.67" */
export const formatKobo = (kobo: number) =>
  "\u20a6" + (Math.round(kobo) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** kobo -> the text shown in a price input ("2916.67", "8000") */
export const koboToInput = (kobo: number | null | undefined) => {
  if (kobo == null) return "";
  const n = Math.round(kobo);
  return n % 100 === 0 ? String(n / 100) : (n / 100).toFixed(2);
};
