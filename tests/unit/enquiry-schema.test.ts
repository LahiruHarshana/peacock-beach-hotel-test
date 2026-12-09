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

  it("accepts a spaced international phone and stores digits with a plus", () => {
    const ok = enquirySchema.safeParse({
      guestName: "Sam Guest",
      phone: "+94 77 123 4567",
      checkIn: "2026-12-01",
      checkOut: "2026-12-05",
      guests: 2,
      channel: "whatsapp",
      locale: "en",
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.phone).toBe("+94771234567");
  });

  it("rejects phone numbers without a country code or with the wrong length", () => {
    for (const phone of ["0771234567", "12345", "not-a-phone", "+123", "+1234567890123456"]) {
      const bad = enquirySchema.safeParse({
        guestName: "Sam Guest",
        phone,
        checkIn: "2026-12-01",
        checkOut: "2026-12-05",
        guests: 2,
        channel: "whatsapp",
        locale: "en",
      });
      expect(bad.success, phone).toBe(false);
    }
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