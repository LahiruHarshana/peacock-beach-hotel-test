import { describe, expect, it } from "vitest";
import { canAccessEntity } from "@/lib/content/cms-permissions";

describe("cms entity permissions", () => {
  it("denies EDITOR from settings entities", () => {
    expect(canAccessEntity("EDITOR", "settings:main", "read")).toBe(false);
    expect(canAccessEntity("EDITOR", "static:home-photos.hero", "read")).toBe(true);
  });

  it("allows OWNER on room drafts", () => {
    expect(canAccessEntity("OWNER", "room:sunset-ocean-suite", "write")).toBe(true);
  });

  it("denies GUEST_RELATIONS from CMS", () => {
    expect(canAccessEntity("GUEST_RELATIONS", "static:home-photos.hero", "read")).toBe(false);
  });
});