import { describe, expect, it } from "vitest";
import { getSeasonalTheme } from "./seasonal-theme";

const at = (iso: string) => new Date(`${iso}T12:00:00-03:00`);

describe("getSeasonalTheme", () => {
  it("enables the Christmas theme from November 20 through January 6", () => {
    expect(getSeasonalTheme(at("2026-11-20"))).toBe("christmas");
    expect(getSeasonalTheme(at("2026-12-24"))).toBe("christmas");
    expect(getSeasonalTheme(at("2027-01-06"))).toBe("christmas");
  });

  it("stays neutral outside the holiday season", () => {
    expect(getSeasonalTheme(at("2026-11-19"))).toBe("none");
    expect(getSeasonalTheme(at("2027-01-07"))).toBe("none");
    expect(getSeasonalTheme(at("2026-07-15"))).toBe("none");
  });

  it("lets an explicit override force or disable the theme", () => {
    expect(getSeasonalTheme(at("2026-07-15"), "christmas")).toBe("christmas");
    expect(getSeasonalTheme(at("2026-12-24"), "off")).toBe("none");
    expect(getSeasonalTheme(at("2026-12-24"), "unexpected")).toBe("christmas");
  });
});
