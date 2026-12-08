import { roleHasPermission, type UserRole } from "@/lib/auth/roles";

export const DINING_OPERATIONAL_PERMISSIONS = [
  "dining:reservations:read",
  "dining:reservations:write",
  "dining:tables:manage",
  "dining:seating:manage",
  "dining:waitlist:manage",
  "dining:orders:read",
  "dining:orders:write",
  "dining:kitchen:read",
  "dining:kitchen:write",
  "dining:menu:manage",
  "dining:reports",
  "dining:guest-pii",
] as const;

export type DiningOperationalPermission = (typeof DINING_OPERATIONAL_PERMISSIONS)[number];

const READ_ALIASES: DiningOperationalPermission[] = [
  "dining:reservations:read",
  "dining:orders:read",
  "dining:kitchen:read",
  "dining:reports",
];

const WRITE_ALIASES: DiningOperationalPermission[] = [
  "dining:reservations:write",
  "dining:tables:manage",
  "dining:seating:manage",
  "dining:waitlist:manage",
  "dining:orders:write",
  "dining:kitchen:write",
  "dining:menu:manage",
];

export function roleHasDiningPermission(role: UserRole, permission: DiningOperationalPermission): boolean {
  if (roleHasPermission(role, permission)) return true;
  if (READ_ALIASES.includes(permission) && roleHasPermission(role, "dining:read")) return true;
  if (WRITE_ALIASES.includes(permission) && roleHasPermission(role, "dining:write")) return true;
  return false;
}