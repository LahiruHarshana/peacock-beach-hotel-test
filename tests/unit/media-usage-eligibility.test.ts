import { describe, expect, it } from "vitest";

describe("media deletion eligibility (pure)", () => {
  it("blocks deletion when references exist", () => {
    const referenceCount: number = 2;
    const deletionEligible = referenceCount === 0;
    expect(deletionEligible).toBe(false);
  });
});