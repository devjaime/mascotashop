import { describe, expect, it } from "vitest";
import { parseBankTransferSettings, transferOrderTotal } from "./bank-transfer";

describe("parseBankTransferSettings", () => {
  it("defaults transfer to disabled until an admin configures it", () => {
    expect(parseBankTransferSettings({})).toEqual({
      enabled: false,
      bank_name: "",
      account_type: "",
      account_number: "",
      rut: "",
      email: "",
      account_holder: "",
      shipping_instructions: "Coordina el envío o retiro según se indique en estas instrucciones. Espera la confirmación del total antes de transferir.",
    });
  });

  it("requires valid bank details when enabled and keeps holder optional", () => {
    expect(parseBankTransferSettings({
      enabled: true,
      bank_name: "Banco de prueba",
      account_type: "corriente",
      account_number: "12345678",
      rut: "12.345.678-5",
      email: "pagos@example.test",
      account_holder: "",
    })).toMatchObject({ enabled: true, bank_name: "Banco de prueba", account_holder: "" });
    expect(() => parseBankTransferSettings({ enabled: true })).toThrow();
  });
});

describe("transferOrderTotal", () => {
  it("keeps coordinated shipping separate from the amount to transfer", () => {
    expect(transferOrderTotal({ shipping_mode: "coordinate", flat_shipping_rate: 0, free_shipping_threshold: null }, 1000))
      .toEqual({ shipping: null, total: null });
  });

  it("rejects Shipit pricing it cannot calculate", () => {
    expect(() => transferOrderTotal({ shipping_mode: "shipit", flat_shipping_rate: 0, free_shipping_threshold: null }, 1000))
      .toThrow(/envío/i);
  });

  it("uses server shipping settings to calculate the transfer amount", () => {
    expect(transferOrderTotal({ shipping_mode: "flat_rate", flat_shipping_rate: 2500, free_shipping_threshold: null }, 1000)).toEqual({ shipping: 2500, total: 3500 });
  });

  it("treats an explicit zero free-shipping threshold as free shipping", () => {
    expect(transferOrderTotal({ shipping_mode: "flat_rate", flat_shipping_rate: 2500, free_shipping_threshold: 0 }, 1000)).toEqual({ shipping: 0, total: 1000 });
  });
});
