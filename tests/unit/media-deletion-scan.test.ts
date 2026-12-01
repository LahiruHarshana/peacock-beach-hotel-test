import { describe, expect, it } from "vitest";

function deletionEligible(scanComplete: boolean, referenceCount: number) {
  return scanComplete && referenceCount === 0;
}

describe("media deletion scan policy", () => {
  it("blocks when scan is incomplete even with zero DB references", () => {
    expect(deletionEligible(false, 0)).toBe(false);
  });

  it("blocks when references exist", () => {
    expect(deletionEligible(true, 2)).toBe(false);
  });

  it("allows only when scan complete and unreferenced", () => {
    expect(deletionEligible(true, 0)).toBe(true);
  });
});