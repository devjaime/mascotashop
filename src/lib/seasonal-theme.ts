export type SeasonalTheme = "christmas" | "none";

const STORE_TIME_ZONE = "America/Santiago";

/**
 * Resolves the storefront's seasonal theme.
 * Christmas runs from November 20 to January 6 (store time zone).
 * `NEXT_PUBLIC_SEASONAL_THEME` can force it ("christmas") or turn it off ("off").
 */
export function getSeasonalTheme(now: Date = new Date(), override: string | undefined = process.env.NEXT_PUBLIC_SEASONAL_THEME): SeasonalTheme {
  if (override === "off") return "none";
  if (override === "christmas") return "christmas";
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: STORE_TIME_ZONE, month: "numeric", day: "numeric" }).formatToParts(now);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  const inSeason = (month === 11 && day >= 20) || month === 12 || (month === 1 && day <= 6);
  return inSeason ? "christmas" : "none";
}
