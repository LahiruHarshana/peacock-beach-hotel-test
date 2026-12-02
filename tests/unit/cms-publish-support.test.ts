import { describe, expect, it } from "vitest";
import { getPublishSupport } from "@/lib/content/cms-publish-support";

describe("getPublishSupport", () => {
  it("disallows static slots", () => {
    const row = getPublishSupport("static_slot", "static:home-photos.hero");
    expect(row.canPublish).toBe(false);
    expect(row.publishMedia).toBe(false);
  });
  it("allows database entities", () => {
    expect(getPublishSupport("room", "room:test").canPublish).toBe(true);
    expect(getPublishSupport("event", "event:test").canPublish).toBe(true);
    expect(getPublishSupport("menu_item", "menu:abc").canPublish).toBe(true);
    expect(getPublishSupport("site_settings", "settings:main").canPublish).toBe(true);
  });
});