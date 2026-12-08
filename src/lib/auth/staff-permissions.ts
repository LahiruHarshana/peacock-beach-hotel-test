import "server-only";
import type { AdminPermission } from "@/lib/auth/roles";
import { requireAdminPermission, type AdminSessionUser } from "@/lib/auth/session";

export type StaffAdminPermission = Extract<
  AdminPermission,
  | "staff:read"
  | "staff:create"
  | "staff:update"
  | "staff:activate"
  | "staff:deactivate"
  | "staff:roles:read"
  | "staff:roles:assign"
  | "staff:departments:manage"
  | "staff:security:read"
  | "staff:password-reset"
  | "staff:sessions:read"
  | "staff:sessions:revoke"
>;

export async function requireStaffPermission(
  permission: StaffAdminPermission,
  req?: Request,
): Promise<AdminSessionUser> {
  return requireAdminPermission(permission, req);
}