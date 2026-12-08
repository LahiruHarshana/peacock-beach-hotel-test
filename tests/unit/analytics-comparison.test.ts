import { describe, expect, it } from "vitest";
import { computeComparison } from "@/lib/analytics/comparison";

describe("analytics comparison", () => {
  it("computes percent delta", () => {
    const result = computeComparison(120, 100);
    expect(result.absolute).toBe(20);
    expect(result.percentLabel).toBe("+20%");
  });

  it("handles zero previous period", () => {
    const result = computeComparison(5, 0);
    expect(result.percentLabel).toBe("New activity");
  });

  it("avoids NaN when previous missing", () => {
    const result = computeComparison(10, null);
    expect(result.percent).toBeNull();
    expect(result.percentLabel).toBe("—");
  });
});