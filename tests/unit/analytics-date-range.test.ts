import { describe, expect, it } from "vitest";
import { normalizeAnalyticsRange, utcBoundsForColomboRange, ANALYTICS_MAX_RANGE_DAYS } from "@/lib/analytics/date-range";
import { DomainError } from "@/lib/errors/api";

describe("analytics date range", () => {
  const now = new Date("2026-06-15T10:00:00.000Z");

  it("resolves last_7_days preset", () => {
    const range = normalizeAnalyticsRange({ preset: "last_7_days", now });
    expect(range.from).toBe("2026-06-09");
    expect(range.to).toBe("2026-06-15");
  });

  it("builds equal-length comparison period", () => {
    const range = normalizeAnalyticsRange({ preset: "last_7_days", compare: true, now });
    expect(range.compareFrom).toBe("2026-06-02");
    expect(range.compareTo).toBe("2026-06-08");
  });

  it("rejects oversized custom ranges", () => {
    expect(() =>
      utcBoundsForColomboRange("2020-01-01", "2026-01-01"),
    ).toThrow(DomainError);
    expect(() =>
      utcBoundsForColomboRange("2020-01-01", "2020-12-31"),
    ).not.toThrow();
    expect(ANALYTICS_MAX_RANGE_DAYS).toBe(366);
  });
});