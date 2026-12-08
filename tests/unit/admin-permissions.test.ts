import { describe, expect, it } from "vitest";
import { filterNavItems } from "@/lib/admin/permissions";

describe("filterNavItems", () => {
  it("hides settings from editors", () => {
    const items = filterNavItems("EDITOR");
    expect(items.some((item) => item.href === "/admin/settings")).toBe(false);
    expect(items.some((item) => item.href === "/admin/rooms")).toBe(true);
  });

  it("limits review moderators to review routes", () => {
    const items = filterNavItems("REVIEW_MODERATOR");
    expect(items.map((item) => item.href)).toEqual([
      "/admin",
      "/admin/reviews",
      "/admin/notifications",
      "/admin/notifications/preferences",
      "/admin/account/security",
      "/admin/account/access-requests",
    ]);
  });

  it("exposes CRM routes to guest relations only", () => {
    const items = filterNavItems("GUEST_RELATIONS").map((i) => i.href);
    expect(items).toContain("/admin/enquiries");
    expect(items).toContain("/admin/enquiries/follow-ups");
    expect(items).not.toContain("/admin/enquiries/reports");
    expect(items).not.toContain("/admin/settings");
  });

  it("hides CRM from editors", () => {
    const items = filterNavItems("EDITOR");
    expect(items.some((i) => i.href.startsWith("/admin/enquiries"))).toBe(false);
  });
});