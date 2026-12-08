import { describe, expect, it } from "vitest";
import { normalizeTableOperationalStatus } from "@/lib/dining/operational-types";

describe("table operational status", () => {
  it("defaults inactive tables to UNAVAILABLE", () => {
    expect(normalizeTableOperationalStatus(undefined, false)).toBe("UNAVAILABLE");
  });

  it("defaults active tables to AVAILABLE", () => {
    expect(normalizeTableOperationalStatus(undefined, true)).toBe("AVAILABLE");
  });

  it("preserves cleaning state", () => {
    expect(normalizeTableOperationalStatus("CLEANING", true)).toBe("CLEANING");
  });
});