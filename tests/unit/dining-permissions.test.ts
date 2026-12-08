import { describe, expect, it } from "vitest";
import { roleHasDiningPermission } from "@/lib/auth/dining-permission-policy";

describe("dining permissions", () => {
  it("grants legacy dining:read to EDITOR via alias", () => {
    expect(roleHasDiningPermission("EDITOR", "dining:reservations:read")).toBe(true);
    expect(roleHasDiningPermission("EDITOR", "dining:kitchen:read")).toBe(true);
  });

  it("denies guest relations from dining operations", () => {
    expect(roleHasDiningPermission("GUEST_RELATIONS", "dining:reservations:read")).toBe(false);
    expect(roleHasDiningPermission("GUEST_RELATIONS", "dining:seating:manage")).toBe(false);
  });

  it("allows OWNER granular permissions", () => {
    expect(roleHasDiningPermission("OWNER", "dining:waitlist:manage")).toBe(true);
    expect(roleHasDiningPermission("OWNER", "dining:reports")).toBe(true);
  });

  it("scopes restaurant kitchen without guest PII", () => {
    expect(roleHasDiningPermission("RESTAURANT_KITCHEN", "dining:kitchen:write")).toBe(true);
    expect(roleHasDiningPermission("RESTAURANT_KITCHEN", "dining:guest-pii")).toBe(false);
    expect(roleHasDiningPermission("RESTAURANT_KITCHEN", "dining:reservations:read")).toBe(false);
  });

  it("allows restaurant host reservation and guest contact access", () => {
    expect(roleHasDiningPermission("RESTAURANT_HOST", "dining:reservations:write")).toBe(true);
    expect(roleHasDiningPermission("RESTAURANT_HOST", "dining:guest-pii")).toBe(true);
    expect(roleHasDiningPermission("RESTAURANT_HOST", "dining:kitchen:write")).toBe(false);
  });

  it("does not grant guest PII via legacy dining:read alone", () => {
    expect(roleHasDiningPermission("RESTAURANT_SERVICE", "dining:guest-pii")).toBe(false);
  });
});