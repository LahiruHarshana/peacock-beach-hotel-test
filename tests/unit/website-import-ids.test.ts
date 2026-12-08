import { describe, expect, it } from "vitest";
import { proposedWebsiteImportPublicId, websiteImportNamespace } from "@/lib/media/website-import-ids";

describe("website import public IDs", () => {
  it("uses environment-specific namespaces", () => {
    expect(websiteImportNamespace("staging")).toBe("peacock-test/website");
    expect(websiteImportNamespace("production")).toBe("peacock/prod/website");
    expect(proposedWebsiteImportPublicId("/foods/plated-seared-fish.webp", "staging")).toBe(
      "peacock-test/website/restaurant/plated-seared-fish",
    );
  });

  it("preserves development room still IDs", () => {
    expect(proposedWebsiteImportPublicId("/rooms/room-coastal-balcony.webp", "development")).toBe(
      "peacock/dev/rooms/room-coastal-balcony",
    );
  });
});