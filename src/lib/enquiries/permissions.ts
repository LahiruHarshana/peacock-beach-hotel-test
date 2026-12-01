import { roleHasPermission, type AdminPermission, type UserRole } from "@/lib/auth/roles";

export const ENQUIRY_PERMISSIONS = [
  "enquiries:read",
  "enquiries:read-pii",
  "enquiries:write",
  "enquiries:assign",
  "enquiries:notes",
  "enquiries:follow-ups",
  "enquiries:reports",
  "enquiries:export",
] as const;

export type EnquiryPermission = (typeof ENQUIRY_PERMISSIONS)[number];

export function roleHasEnquiryPermission(role: UserRole, permission: EnquiryPermission): boolean {
  return roleHasPermission(role, permission as AdminPermission);
}

export function canViewEnquiryPii(role: UserRole): boolean {
  return roleHasEnquiryPermission(role, "enquiries:read-pii");
}