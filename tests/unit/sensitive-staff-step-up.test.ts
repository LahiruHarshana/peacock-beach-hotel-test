import { describe, expect, it } from "vitest";
import { isPrivilegedStaffRole, roleChangeRequiresStepUp } from "@/lib/staff/sensitive-staff-step-up";

describe("sensitive staff step-up policy", () => {
  it("requires step-up for OWNER assignment", () => {
    expect(roleChangeRequiresStepUp("EDITOR", "OWNER")).toBe(true);
  });

  it("requires step-up when demoting OWNER", () => {
    expect(roleChangeRequiresStepUp("OWNER", "EDITOR")).toBe(true);
  });

  it("treats OWNER as privileged target", () => {
    expect(isPrivilegedStaffRole("OWNER")).toBe(true);
    expect(isPrivilegedStaffRole("EDITOR")).toBe(false);
  });
});