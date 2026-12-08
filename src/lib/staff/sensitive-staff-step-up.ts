import type { UserRole } from "@/lib/auth/roles";
import { roleHasPermission } from "@/lib/auth/roles";

/** Roles that can administer other privileged staff accounts. */
export function isPrivilegedStaffRole(role: UserRole): boolean {
  return role === "OWNER" || roleHasPermission(role, "staff:roles:assign");
}

export function roleChangeRequiresStepUp(currentRole: UserRole, nextRole: UserRole): boolean {
  return currentRole === "OWNER" || nextRole === "OWNER" || isPrivilegedStaffRole(currentRole);
}

export function staffTargetRequiresStepUp(targetRole: UserRole): boolean {
  return isPrivilegedStaffRole(targetRole);
}