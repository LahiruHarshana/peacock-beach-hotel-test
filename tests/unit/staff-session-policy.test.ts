import { afterEach, describe, expect, it } from "vitest";
import { describeLegacyJwtCutover, legacyJwtWithoutSessionAllowed } from "@/lib/security/staff-session-policy";

describe("staff session policy", () => {
  afterEach(() => {
    delete process.env.PEACOCK_LEGACY_JWT_ALLOW;
  });

  it("requires staff sessions when legacy allow is unset", () => {
    expect(legacyJwtWithoutSessionAllowed()).toBe(false);
    expect(describeLegacyJwtCutover().mode).toBe("session_required");
  });

  it("allows documented compatibility window when explicitly enabled", () => {
    process.env.PEACOCK_LEGACY_JWT_ALLOW = "1";
    expect(legacyJwtWithoutSessionAllowed()).toBe(true);
    expect(describeLegacyJwtCutover().mode).toBe("legacy_compat");
  });
});