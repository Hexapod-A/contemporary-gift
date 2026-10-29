import { site } from "./site";

export const deliveryFor = (subtotal: number) => (subtotal === 0 || subtotal >= site.freeDeliveryFrom ? 0 : site.deliveryFee);
