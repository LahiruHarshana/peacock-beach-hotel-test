import { describe, expect, it } from "vitest";
import { ROLES } from "@/lib/auth/roles";
import { roleHasMediaPermission } from "@/lib/auth/media-permission-policy";
import { filterMediaReferencesForRole } from "@/server/services/media-reference-scan";

const refs = [
  { resourceType: "content_draft", resourceId: "room:x", field: "DRAFT", sensitivity: "restricted" as const },
  { resourceType: "site_settings", resourceId: "main", field: "heroImagePublicId", sensitivity: "restricted" as const },
  { resourceType: "room", resourceId: "suite", field: "images", sensitivity: "public" as const },
];

describe("media role matrix", () => {
  for (const role of ROLES) {
    it(`${role} media:upload policy`, () => {
      const upload = roleHasMediaPermission(role, "media:upload");
      if (role.startsWith("RESTAURANT_") || role === "GUEST_RELATIONS" || role === "REVIEW_MODERATOR") {
        expect(upload).toBe(false);
      }
    });
  }

  it("RESTAURANT_KITCHEN cannot view sensitive usage details", () => {
    const { visible, hiddenCount } = filterMediaReferencesForRole("RESTAURANT_KITCHEN", refs);
    expect(visible.length).toBeLessThan(refs.length);
    expect(hiddenCount).toBeGreaterThan(0);
  });

  it("OWNER sees all sample references", () => {
    const { visible } = filterMediaReferencesForRole("OWNER", refs);
    expect(visible.length).toBe(refs.length);
  });
});