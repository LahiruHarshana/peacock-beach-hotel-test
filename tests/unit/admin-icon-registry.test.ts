import { describe, expect, it } from "vitest";
import { ADMIN_NAV_ICON_NAMES } from "@/lib/admin/navigation";
import { ADMIN_ICON_REGISTRY_KEYS } from "@/components/admin-v2/navigation/admin-icon-registry";

describe("admin icon registry", () => {
  it("matches navigation icon allow-list exactly", () => {
    expect([...ADMIN_ICON_REGISTRY_KEYS].sort()).toEqual([...ADMIN_NAV_ICON_NAMES].sort());
  });
});