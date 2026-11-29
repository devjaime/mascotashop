import type { StoreSettings } from "./store-settings";

type EditableSettings = Omit<StoreSettings, "bank_transfer_available">;

const stringValue = (value: unknown) => typeof value === "string" ? value.trim() : "";
const optionalEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const handle = /^[A-Za-z0-9._]{1,30}$/;

export function parseStoreSettingsInput(input: Record<string, unknown>): EditableSettings {
  const contact_email = stringValue(input.contact_email).toLowerCase();
  const whatsapp = stringValue(input.whatsapp).replace(/[^\d+]/g, "").replace(/^\+/, "");
  const instagram = stringValue(input.instagram).replace(/^@/, "");
  const facebook = stringValue(input.facebook);
  const tiktok = stringValue(input.tiktok).replace(/^@/, "");
  const shipping_mode = stringValue(input.shipping_mode);
  const rateText = stringValue(input.flat_shipping_rate) || "0";
  const thresholdText = stringValue(input.free_shipping_threshold);
  const pickup_enabled = input.pickup_enabled === "on" || input.pickup_enabled === true;
  const pickup_instructions = stringValue(input.pickup_instructions);
  const shipping_notice = stringValue(input.shipping_notice);

  if (contact_email && (contact_email.length > 254 || !optionalEmail.test(contact_email))) throw new Error("Indica un correo público válido.");
  if (whatsapp && !/^\d{8,15}$/.test(whatsapp)) throw new Error("Indica un teléfono con código de país válido.");
  if (instagram && !handle.test(instagram)) throw new Error("Indica solo el usuario de Instagram, sin URL.");
  if (facebook && (!/^https:\/\//i.test(facebook) || !URL.canParse(facebook) || facebook.length > 500)) throw new Error("Indica una URL segura de Facebook.");
  if (tiktok && !handle.test(tiktok)) throw new Error("Indica solo el usuario de TikTok, sin URL.");
  if (!["coordinate", "flat_rate", "shipit"].includes(shipping_mode) || !/^\d+$/.test(rateText) || (thresholdText && !/^\d+$/.test(thresholdText))) throw new Error("Revisa los valores de envío.");
  const flat_shipping_rate = Number(rateText);
  const free_shipping_threshold = thresholdText ? Number(thresholdText) : null;
  if (!Number.isSafeInteger(flat_shipping_rate) || (free_shipping_threshold !== null && !Number.isSafeInteger(free_shipping_threshold))) throw new Error("Revisa los valores de envío.");
  if (pickup_enabled && !pickup_instructions) throw new Error("Agrega instrucciones y dirección de retiro antes de habilitarlo.");
  if (pickup_instructions.length > 500 || shipping_notice.length > 200) throw new Error("Las instrucciones de retiro o el aviso de envío son demasiado largos.");

  return { contact_email, whatsapp, instagram, facebook, tiktok, shipping_mode: shipping_mode as EditableSettings["shipping_mode"], flat_shipping_rate, free_shipping_threshold, pickup_enabled, pickup_instructions, shipping_notice };
}

export function assertUpdatedSingleton(result: { id: boolean | null | undefined; error: { message: string } | null }) {
  if (result.error) throw new Error(`No se pudo guardar la configuración: ${result.error.message}`);
  if (result.id !== true) throw new Error("No se pudo guardar la configuración: no se encontró el registro de la tienda.");
}
