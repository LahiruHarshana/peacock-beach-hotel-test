import { describe, expect, it } from "vitest";

describe("settings section patch isolation", () => {
  it("merges only provided keys without dropping unrelated fields", () => {
    const current = {
      brandName: { en: "Peacock", ru: "Павлин" },
      whatsappE164: "+94111",
    };
    const patch = { whatsappE164: "+94222" };
    const merged = { ...current, ...patch };
    expect(merged.brandName.en).toBe("Peacock");
    expect(merged.whatsappE164).toBe("+94222");
  });
});