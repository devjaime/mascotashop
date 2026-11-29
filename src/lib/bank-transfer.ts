import type { StoreSettings } from "./store-settings";

export type BankTransferSettings = {
  enabled: boolean;
  bank_name: string;
  account_type: string;
  account_number: string;
  rut: string;
  email: string;
  account_holder: string;
  shipping_instructions: string;
};

export const DEFAULT_TRANSFER_SHIPPING_INSTRUCTIONS = "Coordina el envío o retiro según se indique en estas instrucciones. Espera la confirmación del total antes de transferir.";

export const emptyBankTransferSettings: BankTransferSettings = {
  enabled: false,
  bank_name: "",
  account_type: "",
  account_number: "",
  rut: "",
  email: "",
  account_holder: "",
  shipping_instructions: DEFAULT_TRANSFER_SHIPPING_INSTRUCTIONS,
};

const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

export function parseBankTransferSettings(value: Record<string, unknown>): BankTransferSettings {
  const settings = {
    enabled: value.enabled === true || value.enabled === "on" || value.enabled === "true",
    bank_name: text(value.bank_name),
    account_type: text(value.account_type),
    account_number: text(value.account_number),
    rut: text(value.rut),
    email: text(value.email).toLowerCase(),
    account_holder: text(value.account_holder),
    shipping_instructions: text(value.shipping_instructions) || DEFAULT_TRANSFER_SHIPPING_INSTRUCTIONS,
  };
  if (!settings.enabled) return settings;
  if (settings.bank_name.length < 2 || settings.bank_name.length > 100) throw new Error("Indica un banco válido.");
  if (!(["corriente", "vista", "ahorro"] as string[]).includes(settings.account_type)) throw new Error("Selecciona un tipo de cuenta válido.");
  if (settings.account_number.length < 4 || settings.account_number.length > 40) throw new Error("Indica un número de cuenta válido.");
  if (!/^\d{1,2}\.?\d{3}\.?\d{3}-?[\dkK]$/.test(settings.rut)) throw new Error("Indica un RUT válido.");
  if (settings.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email)) throw new Error("Indica un correo válido.");
  if (settings.account_holder.length > 120) throw new Error("El titular no puede superar 120 caracteres.");
  if (settings.shipping_instructions.length > 500) throw new Error("Las instrucciones no pueden superar 500 caracteres.");
  return settings;
}

export function transferOrderTotal(settings: Pick<StoreSettings, "shipping_mode" | "flat_shipping_rate" | "free_shipping_threshold">, subtotal: number) {
  if (settings.shipping_mode === "coordinate") return { shipping: null, total: null };
  if (settings.shipping_mode !== "flat_rate") throw new Error("El envío debe tener una tarifa fija configurada para pagar por transferencia.");
  const shipping = settings.free_shipping_threshold !== null && subtotal >= settings.free_shipping_threshold
    ? 0
    : settings.flat_shipping_rate;
  return { shipping, total: subtotal + shipping };
}
