import { describe, expect, it } from "vitest";
import { metaDescriptionFromText } from "@/lib/seo/meta-description";

describe("metaDescriptionFromText", () => {
  it("drops placeholder copy", () => {
    expect(metaDescriptionFromText("CONTENT REQUIRED — pending")).toBeUndefined();
  });

  it("clips long descriptions", () => {
    const long = "word ".repeat(50).trim();
    const clipped = metaDescriptionFromText(long);
    expect(clipped).toBeDefined();
    expect(clipped!.length).toBeLessThanOrEqual(161);
    expect(clipped!.endsWith("…")).toBe(true);
  });
});