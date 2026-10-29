import { site as defaultSite } from "./site";

// The fee and the free-delivery level can be changed in the admin panel (Settings); pass those in.
export const deliveryFor = (subtotal: number, s: { deliveryFee: number; freeDeliveryFrom: number } = defaultSite) =>
  subtotal === 0 || subtotal >= s.freeDeliveryFrom ? 0 : s.deliveryFee;
