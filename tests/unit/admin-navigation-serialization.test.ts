import { describe, expect, it } from "vitest";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ICON_NAMES,
  flattenNavItems,
  type AdminNavGroup,
  type AdminNavItem,
} from "@/lib/admin/navigation";
import { filterNavGroups } from "@/lib/admin/permissions";
import { ROLES } from "@/lib/auth/roles";

function collectIcons(groups: AdminNavGroup[]): string[] {
  return flattenNavItems(groups).map((item) => item.icon);
}

describe("admin navigation serialization", () => {
  it("uses string icon identifiers only", () => {
    for (const item of flattenNavItems(ADMIN_NAV_GROUPS)) {
      expect(typeof item.icon).toBe("string");
      expect(item.icon.length).toBeGreaterThan(0);
      expect(Object.getPrototypeOf(item.icon)).toBe(String.prototype);
    }
  });

  it("serializes navigation groups as plain JSON", () => {
    const json = JSON.stringify(ADMIN_NAV_GROUPS);
    expect(json).not.toContain("$$typeof");
    const revived = JSON.parse(json) as AdminNavGroup[];
    expect(revived).toHaveLength(ADMIN_NAV_GROUPS.length);
  });

  it("maps every navigation icon to the registry allow-list", () => {
    const registry = new Set(ADMIN_NAV_ICON_NAMES);
    for (const icon of collectIcons(ADMIN_NAV_GROUPS)) {
      expect(registry.has(icon as (typeof ADMIN_NAV_ICON_NAMES)[number])).toBe(true);
    }
  });

  it("keeps filtered navigation serializable per role", () => {
    for (const role of ROLES) {
      const groups = filterNavGroups(role);
      const json = JSON.stringify(groups);
      expect(json).not.toContain("$$typeof");
      const items = flattenNavItems(groups);
      for (const item of items) {
        expect(typeof (item as AdminNavItem).icon).toBe("string");
      }
    }
  });
});