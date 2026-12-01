import { describe, expect, it } from "vitest";
import { colomboDayKey, isFollowUpOverdueColombo, resolveNextFollowUpAt } from "@/lib/enquiries/follow-up-policy";

describe("follow-up policy", () => {
  it("uses earliest pending due date for open enquiries", () => {
    const earlier = new Date("2026-01-10T12:00:00.000Z");
    const later = new Date("2026-01-15T12:00:00.000Z");
    expect(resolveNextFollowUpAt("NEW", [later, earlier])).toEqual(earlier);
  });

  it("clears summary when enquiry is closed", () => {
    expect(resolveNextFollowUpAt("LOST", [new Date()])).toBeNull();
    expect(resolveNextFollowUpAt("CONVERTED", [new Date()])).toBeNull();
  });

  it("marks overdue relative to now", () => {
    const past = new Date(Date.now() - 60_000);
    expect(isFollowUpOverdueColombo(past, new Date())).toBe(true);
  });

  it("formats Asia/Colombo day keys", () => {
    const key = colomboDayKey(new Date("2026-01-01T20:30:00.000Z"));
    expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});