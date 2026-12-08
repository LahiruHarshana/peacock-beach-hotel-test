import { describe, expect, it } from "vitest";
import { filterMediaReferencesForRole } from "@/server/services/media-reference-scan";

describe("media usage authorization", () => {
  it("hides drafts from restaurant roles but counts them", () => {
    const refs = [
      { resourceType: "content_draft", resourceId: "room:secret", field: "DRAFT", sensitivity: "restricted" as const },
      { resourceType: "website_slot", resourceId: "hero", field: "home/hero", sensitivity: "public" as const },
    ];
    const { visible, hiddenCount } = filterMediaReferencesForRole("RESTAURANT_KITCHEN", refs);
    expect(visible.length).toBe(0);
    expect(hiddenCount).toBe(2);
  });

  it("shows rooms to editors", () => {
    const refs = [
      { resourceType: "room", resourceId: "suite", field: "images", sensitivity: "restricted" as const },
    ];
    const { visible, hiddenCount } = filterMediaReferencesForRole("EDITOR", refs);
    expect(visible.length).toBe(1);
    expect(hiddenCount).toBe(0);
  });
});