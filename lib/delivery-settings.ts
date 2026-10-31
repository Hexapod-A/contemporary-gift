// Delivery settings saved from Admin > Settings (settings row key "delivery", server-only).
// Safe to import in the browser (no secrets here); the API key lives only in the env.

export type DeliverySettings = {
  /** Use Chowdeck for live delivery fees and riders (needs CHOWDECK_API_KEY too). */
  chowdeckEnabled: boolean;
  /** Book the rider automatically as soon as payment is confirmed. Off = book from the admin panel. */
  autoBook: boolean;
  /** Where riders collect orders. Coordinates are more exact; the address alone also works. */
  pickupAddress: string;
  pickupLat: number | null;
  pickupLng: number | null;
  /** Who the rider calls at the store. */
  pickupName: string;
  pickupPhone: string;
  pickupEmail: string;
  /** What Chowdeck is told the parcel is. */
  itemType: string;
  /** How long a live quote is shown before checkout fetches a fresh one (minutes). */
  quoteMinutes: number;
  /** Warn (admin panel + email) when the Relay wallet drops below this many Naira. */
  lowBalanceAlert: number;
  /** Email the alert address when the wallet is low (at most twice a day). */
  lowBalanceEmail: boolean;
};

export const DEFAULT_DELIVERY: DeliverySettings = {
  chowdeckEnabled: true,
  autoBook: false,
  pickupAddress: "",
  pickupLat: null,
  pickupLng: null,
  pickupName: "",
  pickupPhone: "",
  pickupEmail: "",
  itemType: "groceries",
  quoteMinutes: 15,
  lowBalanceAlert: 10000,
  lowBalanceEmail: true,
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const str = (v: unknown, fallback: string) => (typeof v === "string" ? v.trim() : fallback);

/** Saved values over the defaults. Unknown keys and wrong types are ignored. */
export function mergeDelivery(saved: unknown, base: DeliverySettings = DEFAULT_DELIVERY): DeliverySettings {
  const v = (saved && typeof saved === "object" ? saved : {}) as Record<string, unknown>;
  const lat = "pickupLat" in v ? num(v.pickupLat) : base.pickupLat;
  const lng = "pickupLng" in v ? num(v.pickupLng) : base.pickupLng;
  const qm = num(v.quoteMinutes);
  const lba = num(v.lowBalanceAlert);
  return {
    chowdeckEnabled: typeof v.chowdeckEnabled === "boolean" ? v.chowdeckEnabled : base.chowdeckEnabled,
    autoBook: typeof v.autoBook === "boolean" ? v.autoBook : base.autoBook,
    pickupAddress: str(v.pickupAddress, base.pickupAddress),
    pickupLat: lat !== null && lat >= -90 && lat <= 90 ? lat : null,
    pickupLng: lng !== null && lng >= -180 && lng <= 180 ? lng : null,
    pickupName: str(v.pickupName, base.pickupName),
    pickupPhone: str(v.pickupPhone, base.pickupPhone),
    pickupEmail: str(v.pickupEmail, base.pickupEmail),
    itemType: str(v.itemType, base.itemType) || DEFAULT_DELIVERY.itemType,
    quoteMinutes: qm !== null && qm >= 1 && qm <= 120 ? Math.round(qm) : base.quoteMinutes,
    lowBalanceAlert: lba !== null && lba >= 0 ? Math.round(lba) : base.lowBalanceAlert,
    lowBalanceEmail: typeof v.lowBalanceEmail === "boolean" ? v.lowBalanceEmail : base.lowBalanceEmail,
  };
}

/** True when there is enough pickup information to ask Chowdeck for a quote. */
export const hasPickup = (d: DeliverySettings) =>
  (d.pickupLat !== null && d.pickupLng !== null) || d.pickupAddress.trim().length > 3;

/** What is still missing before riders can be booked (empty = ready). */
export function pickupProblems(d: DeliverySettings): string[] {
  const out: string[] = [];
  if (!hasPickup(d)) out.push("pickup address");
  if (!d.pickupPhone.trim()) out.push("pickup phone");
  return out;
}
