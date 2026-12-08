import { describe, expect, it } from "vitest";
import { roleHasPermission } from "@/lib/auth/roles";

describe("staff permissions", () => {
  it("grants staff administration only to OWNER", () => {
    expect(roleHasPermission("OWNER", "staff:read")).toBe(true);
    expect(roleHasPermission("OWNER", "staff:roles:assign")).toBe(true);
    expect(roleHasPermission("EDITOR", "staff:read")).toBe(false);
    expect(roleHasPermission("RESTAURANT_MANAGER", "staff:read")).toBe(false);
  });

  it("keeps users:manage for settings without implying staff:read", () => {
    expect(roleHasPermission("OWNER", "users:manage")).toBe(true);
    expect(roleHasPermission("EDITOR", "users:manage")).toBe(false);
  });
});