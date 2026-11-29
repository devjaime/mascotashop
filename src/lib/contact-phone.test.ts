import { describe, expect, it } from "vitest";
import { formatContactPhone, getWhatsAppHref, normalizeContactPhone } from "./contact-phone";

describe("normalizeContactPhone", () => {
  it("accepts Chilean and international phone numbers and returns tel-safe digits", () => {
    expect(normalizeContactPhone("+56 9 8765 4321")).toBe("56987654321");
    expect(normalizeContactPhone("+1 (415) 555-2671")).toBe("14155552671");
    expect(formatContactPhone("+56 9 8765 4321")).toBe("+56 9 8765 4321");
  });

  it("rejects empty, malformed, and the configured dummy fallback", () => {
    expect(normalizeContactPhone("")).toBeNull();
    expect(normalizeContactPhone("56912345678")).toBeNull();
    expect(normalizeContactPhone("123")).toBeNull();
    expect(normalizeContactPhone("+56 abc 9876 5432")).toBeNull();
  });

  it("uses the configured phone consistently for WhatsApp and retains optional message text", () => {
    const configuredPhone = "+56 9 8765 4321";
    expect(getWhatsAppHref(configuredPhone)).toBe("https://wa.me/56987654321");
    expect(getWhatsAppHref(configuredPhone, "Consulta tienda")).toBe("https://wa.me/56987654321?text=Consulta%20tienda");
    expect(getWhatsAppHref("56912345678")).toBeNull();
  });
});
