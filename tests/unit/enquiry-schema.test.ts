import { describe, expect, it } from "vitest";
import { enquirySchema } from "@/lib/validation/schemas";

describe("enquirySchema", () => {
  it("requires guest name and valid dates", () => {
    const ok = enquirySchema.safeParse({
      guestName: "Sam Guest",
      phone: "+94771234567",
      checkIn: "2026-12-01",
      checkOut: "2026-12-05",
      guests: 2,
      channel: "whatsapp",
      locale: "en",
    });
    expect(ok.success).toBe(true);
  });

  it("rejects check-out before check-in", () => {
    const bad = enquirySchema.safeParse({
      guestName: "Sam Guest",
      phone: "+94771234567",
      checkIn: "2026-12-10",
      checkOut: "2026-12-05",
      guests: 2,
      channel: "whatsapp",
      locale: "en",
    });
    expect(bad.success).toBe(false);
  });
});