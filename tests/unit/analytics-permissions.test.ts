import { describe, expect, it } from "vitest";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-module-access";

describe("analytics permissions", () => {
  it("denies GUEST_RELATIONS executive analytics", () => {
    expect(roleHasAnalyticsModule("GUEST_RELATIONS", "executive")).toBe(false);
  });

  it("allows RESTAURANT_MANAGER restaurant analytics", () => {
    expect(roleHasAnalyticsModule("RESTAURANT_MANAGER", "restaurant")).toBe(true);
  });

  it("denies EDITOR security analytics", () => {
    expect(roleHasAnalyticsModule("EDITOR", "security")).toBe(false);
  });
});