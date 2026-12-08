import { roleHasPermission, type UserRole } from "@/lib/auth/roles";

export const MEDIA_OPERATIONAL_PERMISSIONS = [
  "media:read",
  "media:upload",
  "media:metadata:write",
  "media:collections:manage",
  "media:usage:read",
  "media:health:read",
  "media:archive",
  "media:restore",
  "media:reports",
  "media:originals:read",
] as const;

export type MediaOperationalPermission = (typeof MEDIA_OPERATIONAL_PERMISSIONS)[number];

const READ_ALIASES: MediaOperationalPermission[] = [
  "media:read",
  "media:usage:read",
  "media:health:read",
  "media:reports",
  "media:originals:read",
];

const WRITE_ALIASES: MediaOperationalPermission[] = [
  "media:upload",
  "media:metadata:write",
  "media:collections:manage",
  "media:archive",
  "media:restore",
];

export function roleHasMediaPermission(role: UserRole, permission: MediaOperationalPermission): boolean {
  if (roleHasPermission(role, permission)) return true;
  if (READ_ALIASES.includes(permission) && roleHasPermission(role, "media:write")) return true;
  if (WRITE_ALIASES.includes(permission) && roleHasPermission(role, "media:write")) return true;
  return false;
}