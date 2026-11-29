const PLACEHOLDER_PHONES = new Set(["56912345678"]);

export function normalizeContactPhone(value: string | null | undefined): string | null {
  const input = value?.trim();
  if (!input || !/^\+?[\d\s().-]+$/.test(input)) return null;

  const digits = input.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) return null;
  if (PLACEHOLDER_PHONES.has(digits) || /^([\d])\1+$/.test(digits)) return null;
  return digits;
}

export function formatContactPhone(value: string): string {
  const digits = normalizeContactPhone(value);
  if (!digits) return "";
  if (digits.startsWith("569") && digits.length === 11) {
    return `+56 9 ${digits.slice(3, 7)} ${digits.slice(7)}`;
  }
  return `+${digits}`;
}

export function getWhatsAppHref(value: string, message?: string): string | null {
  const digits = normalizeContactPhone(value);
  if (!digits) return null;
  const query = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${query}`;
}
