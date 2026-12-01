import { describe, expect, it } from "vitest";
import { normalizeCrmMeta } from "@/lib/enquiries/normalize";
import { canTransitionStatus, statusRequiresClosureReason } from "@/lib/enquiries/transitions";
import { canViewEnquiryPii, roleHasEnquiryPermission } from "@/lib/enquiries/permissions";
import { csvEscapeCell } from "@/lib/enquiries/csv";
import { toListRow } from "@/lib/enquiries/dto";
import { ObjectId } from "mongodb";

describe("enquiry CRM domain", () => {
  it("normalizes legacy documents as UNCLASSIFIED", () => {
    const meta = normalizeCrmMeta(undefined);
    expect(meta.status).toBe("UNCLASSIFIED");
    expect(meta.version).toBe(1);
  });

  it("coerces ISO date strings in CRM meta", () => {
    const meta = normalizeCrmMeta({
      status: "NEW",
      updatedAt: "2025-01-01T00:00:00.000Z",
      nextFollowUpAt: "2025-01-02T00:00:00.000Z",
    } as never);
    expect(meta.nextFollowUpAt?.toISOString()).toBe("2025-01-02T00:00:00.000Z");
  });

  it("validates status transitions", () => {
    expect(canTransitionStatus("NEW", "CONTACTED")).toBe(true);
    expect(canTransitionStatus("NEW", "CONVERTED")).toBe(false);
    expect(statusRequiresClosureReason("LOST")).toBe(true);
  });

  it("restricts PII to enquiries:read-pii", () => {
    expect(canViewEnquiryPii("OWNER")).toBe(true);
    expect(canViewEnquiryPii("GUEST_RELATIONS")).toBe(true);
    expect(canViewEnquiryPii("EDITOR")).toBe(false);
    expect(roleHasEnquiryPermission("OWNER", "enquiries:assign")).toBe(true);
    expect(roleHasEnquiryPermission("GUEST_RELATIONS", "enquiries:assign")).toBe(false);
    expect(roleHasEnquiryPermission("GUEST_RELATIONS", "enquiries:notes")).toBe(true);
    expect(roleHasEnquiryPermission("EDITOR", "enquiries:read")).toBe(false);
  });

  it("redacts guest in list rows without PII", () => {
    const row = toListRow(
      {
        _id: new ObjectId(),
        code: "RQ123",
        guestName: "Ada Lovelace",
        locale: "en",
        checkIn: "2026-01-01",
        checkOut: "2026-01-03",
        guests: 2,
        channel: "whatsapp",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
      false,
    );
    expect(row.guestDisplay).toBe("Guest (restricted)");
  });

  it("prevents CSV formula injection", () => {
    expect(csvEscapeCell("=2+2")).toBe("'=2+2");
    expect(csvEscapeCell("safe")).toBe("safe");
  });
});