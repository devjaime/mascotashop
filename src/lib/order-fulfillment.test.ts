import { describe, expect, it } from "vitest";
import {
  getFulfillmentShippingCost,
  isMercadoPagoAvailableForFulfillment,
  requiresDeliveryAddress,
} from "./order-fulfillment";

describe("fulfillment checkout rules", () => {
  it("does not charge freight for pickup regardless of delivery pricing", () => {
    expect(getFulfillmentShippingCost({ shipping_mode: "flat_rate", flat_shipping_rate: 3500, free_shipping_threshold: 20000 }, "pickup", 12000)).toBe(0);
  });

  it("allows Mercado Pago only when a delivery quote is complete", () => {
    expect(isMercadoPagoAvailableForFulfillment("delivery", "flat_rate")).toBe(true);
    expect(isMercadoPagoAvailableForFulfillment("delivery", "coordinate")).toBe(false);
    expect(isMercadoPagoAvailableForFulfillment("delivery", "shipit")).toBe(false);
    expect(isMercadoPagoAvailableForFulfillment("pickup", "coordinate")).toBe(true);
  });

  it("requires an address only for delivery", () => {
    expect(requiresDeliveryAddress("delivery")).toBe(true);
    expect(requiresDeliveryAddress("pickup")).toBe(false);
  });
});
