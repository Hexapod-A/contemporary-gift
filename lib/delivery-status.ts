// Delivery status words shared by the shop, the order page and the admin panel (safe in the browser).
// Chowdeck Relay statuses (docs): preparing, awaiting_pickup, in_transit, success, rejected.
// The webhook events also use: picked, arrived, completed.
// Ours: not_booked, booking, booking_failed, wallet_low (Relay wallet below the fee), redelivery_requested.

export type DeliveryStage = "pending" | "finding_rider" | "to_store" | "on_the_way" | "arrived" | "delivered" | "cancelled" | "failed" | "wallet_low" | "manual";

const STAGES: Record<string, DeliveryStage> = {
  not_booked: "manual",
  booking: "pending",
  booking_failed: "failed",
  wallet_low: "wallet_low",
  preparing: "finding_rider",
  assigned: "finding_rider",
  awaiting_pickup: "to_store",
  picked: "on_the_way",
  picked_up: "on_the_way",
  in_transit: "on_the_way",
  arrived: "arrived",
  success: "delivered",
  completed: "delivered",
  delivered: "delivered",
  rejected: "cancelled",
  cancelled: "cancelled",
  canceled: "cancelled",
  redelivery_requested: "finding_rider",
};

export const deliveryStage = (status: string | null | undefined): DeliveryStage =>
  STAGES[String(status || "").toLowerCase()] ?? (status ? "pending" : "manual");

const CUSTOMER_LABEL: Record<DeliveryStage, string> = {
  pending: "Booking your rider",
  finding_rider: "Finding a rider",
  to_store: "Rider is picking up your order",
  on_the_way: "On the way to you",
  arrived: "Rider has arrived",
  delivered: "Delivered",
  cancelled: "Delivery cancelled",
  failed: "We're arranging your delivery",
  wallet_low: "We're arranging your delivery",
  manual: "We'll contact you to arrange delivery",
};
const ADMIN_LABEL: Record<DeliveryStage, string> = {
  pending: "Booking…",
  finding_rider: "Finding rider",
  to_store: "Rider heading to store",
  on_the_way: "In transit",
  arrived: "Rider at customer",
  delivered: "Delivered",
  cancelled: "Cancelled",
  failed: "Booking failed",
  wallet_low: "Wallet low – not booked",
  manual: "Not booked",
};

export const customerDeliveryLabel = (status: string | null | undefined) => CUSTOMER_LABEL[deliveryStage(status)];
export const adminDeliveryLabel = (status: string | null | undefined) => ADMIN_LABEL[deliveryStage(status)];

/** Badge tone for the admin panel (matches the order status colours). */
export const deliveryTone = (status: string | null | undefined): string => {
  const s = deliveryStage(status);
  if (s === "delivered") return "delivered";
  if (s === "failed" || s === "wallet_low") return "failed";
  if (s === "cancelled") return "cancelled";
  if (s === "manual") return "pending";
  if (s === "on_the_way" || s === "arrived") return "shipped";
  return "processing";
};

/** Progress steps for the customer's order page. */
export const DELIVERY_STEPS: { stage: DeliveryStage; label: string }[] = [
  { stage: "finding_rider", label: "Rider booked" },
  { stage: "to_store", label: "Picking up" },
  { stage: "on_the_way", label: "On the way" },
  { stage: "delivered", label: "Delivered" },
];
export function stepIndex(status: string | null | undefined): number {
  const s = deliveryStage(status);
  if (s === "arrived") return 2;
  return DELIVERY_STEPS.findIndex((x) => x.stage === s);
}

/** Statuses where cancelling a Chowdeck delivery still makes sense. */
export const canCancelDelivery = (status: string | null | undefined) => ["finding_rider", "to_store", "pending"].includes(deliveryStage(status));
/** Redelivery is for a cancelled or failed Chowdeck delivery. */
export const canRedeliver = (status: string | null | undefined) => deliveryStage(status) === "cancelled";

/** Booking didn't happen and can be retried from the admin panel. */
export const needsBooking = (status: string | null | undefined) => ["failed", "wallet_low", "manual"].includes(deliveryStage(status));
