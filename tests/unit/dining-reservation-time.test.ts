import { describe, expect, it } from "vitest";
import { isReservationStartAllowed } from "@/lib/dining/slots";

/** 17:30 in Asia/Colombo (UTC+5:30) on 2026-12-08. */
const evening = new Date("2026-12-08T12:00:00.000Z");

describe("isReservationStartAllowed", () => {
  it("rejects earlier times on the same hotel day", () => {
    expect(isReservationStartAllowed("2026-12-08", "12:00", evening)).toBe(false);
    expect(isReservationStartAllowed("2026-12-08", "13:00", evening)).toBe(false);
    expect(isReservationStartAllowed("2026-12-08", "14:00", evening)).toBe(false);
    expect(isReservationStartAllowed("2026-12-08", "17:30", evening)).toBe(false);
  });

  it("allows a later slot the same day and any slot tomorrow", () => {
    expect(isReservationStartAllowed("2026-12-08", "18:00", evening)).toBe(true);
    expect(isReservationStartAllowed("2026-12-09", "12:00", evening)).toBe(true);
  });

  it("rejects a past calendar day", () => {
    expect(isReservationStartAllowed("2026-12-07", "19:00", evening)).toBe(false);
  });
});
