import { describe, expect, it } from "vitest";
import { roleHasMediaPermission } from "@/lib/auth/media-permission-policy";

describe("media permissions", () => {
  it("grants EDITOR media metadata via media:write alias", () => {
    expect(roleHasMediaPermission("EDITOR", "media:metadata:write")).toBe(true);
    expect(roleHasMediaPermission("EDITOR", "media:archive")).toBe(true);
  });

  it("denies restaurant roles unrestricted media admin", () => {
    expect(roleHasMediaPermission("RESTAURANT_KITCHEN", "media:upload")).toBe(false);
    expect(roleHasMediaPermission("RESTAURANT_SERVICE", "media:collections:manage")).toBe(false);
  });
});