import { describe, expect, it } from "vitest";
import { parseStoreSettingsInput, assertUpdatedSingleton } from "./store-settings-input";

describe("parseStoreSettingsInput", () => {
  const valid = { shipping_mode: "coordinate", flat_shipping_rate: "0", instagram: "@mascotas.cl", pickup_enabled: "on", pickup_instructions: "Retirar en la dirección indicada." };

  it("normalizes Instagram and optional pickup details", () => {
    expect(parseStoreSettingsInput(valid)).toMatchObject({ instagram: "mascotas.cl", pickup_enabled: true, pickup_instructions: "Retirar en la dirección indicada." });
  });

  it("rejects invalid Instagram and pickup without instructions", () => {
    expect(() => parseStoreSettingsInput({ ...valid, instagram: "https://instagram.com/foo" })).toThrow(/Instagram/);
    expect(() => parseStoreSettingsInput({ ...valid, pickup_instructions: "" })).toThrow(/retiro/);
  });

  it("rejects malformed shipping values and optional fields", () => {
    expect(() => parseStoreSettingsInput({ ...valid, free_shipping_threshold: "1.5" })).toThrow(/envío/);
    expect(() => parseStoreSettingsInput({ ...valid, contact_email: "not-an-email" })).toThrow(/correo/);
  });
});

describe("assertUpdatedSingleton", () => {
  it("accepts only the expected singleton ID", () => {
    expect(() => assertUpdatedSingleton({ id: true, error: null })).not.toThrow();
    expect(() => assertUpdatedSingleton({ id: null, error: null })).toThrow(/guardar/);
    expect(() => assertUpdatedSingleton({ id: false, error: null })).toThrow(/guardar/);
    expect(() => assertUpdatedSingleton({ id: true, error: { message: "denied" } })).toThrow(/denied/);
  });
});
