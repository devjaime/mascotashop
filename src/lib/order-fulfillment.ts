import type { StoreSettings } from "./store-settings";

export type FulfillmentMethod = "delivery" | "pickup";
export type ShippingMode = StoreSettings["shipping_mode"];

export function isFulfillmentMethod(value: unknown): value is FulfillmentMethod {
  return value === "delivery" || value === "pickup";
}

export function requiresDeliveryAddress(method: FulfillmentMethod) {
  return method === "delivery";
}

export function isMercadoPagoAvailableForFulfillment(method: FulfillmentMethod, shippingMode: ShippingMode) {
  return method === "pickup" || shippingMode === "flat_rate";
}

export function getFulfillmentShippingCost(
  settings: Pick<StoreSettings, "shipping_mode" | "flat_shipping_rate" | "free_shipping_threshold">,
  method: FulfillmentMethod,
  subtotal: number,
): number | null {
  if (method === "pickup") return 0;
  if (settings.shipping_mode !== "flat_rate") return null;
  if (settings.free_shipping_threshold !== null && subtotal >= settings.free_shipping_threshold) return 0;
  return settings.flat_shipping_rate;
}
