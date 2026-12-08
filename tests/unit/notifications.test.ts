import { describe, expect, it } from "vitest";
import { buildDeduplicationKey, validateSafePayload } from "@/lib/notifications/deduplication";
import { assertRegisteredEventType, listNotificationEventDefinitions } from "@/lib/notifications/event-registry";
import { isSafeAdminDeepLink } from "@/lib/notifications/deep-links";

describe("notification event registry", () => {
  it("registers supported CRM enquiry created event", () => {
    const def = assertRegisteredEventType("crm.enquiry.created");
    expect(def.sourceModule).toBe("crm");
    expect(def.requiredRecipientPermissions).toContain("enquiries:read");
  });

  it("lists unique event types", () => {
    const defs = listNotificationEventDefinitions();
    const ids = defs.map((d) => d.eventType);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("notification safe payload", () => {
  it("strips sensitive keys", () => {
    const safe = validateSafePayload({
      code: "RQ123",
      guestEmail: "hidden@example.com",
      password: "secret",
      token: "jwt",
    });
    expect(safe.code).toBe("RQ123");
    expect(safe).not.toHaveProperty("guestEmail");
    expect(safe).not.toHaveProperty("password");
  });
});

describe("notification deduplication", () => {
  it("builds stable entity event keys", () => {
    const def = assertRegisteredEventType("crm.enquiry.created");
    expect(buildDeduplicationKey(def, "abc", null)).toBe("crm.enquiry.created:abc");
  });
});

describe("notification deep links", () => {
  it("allows admin paths only", () => {
    expect(isSafeAdminDeepLink("/admin/enquiries/1")).toBe(true);
    expect(isSafeAdminDeepLink("https://evil.test")).toBe(false);
  });
});