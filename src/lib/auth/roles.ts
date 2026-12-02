export const ROLES = ["OWNER", "EDITOR", "REVIEW_MODERATOR", "GUEST_RELATIONS"] as const;
export type UserRole = (typeof ROLES)[number];

export const PERMISSIONS = [
  "rooms:read",
  "rooms:write",
  "events:read",
  "events:write",
  "reviews:read",
  "reviews:moderate",
  "media:write",
  "audit:read",
  "settings:write",
  "users:manage",
  "dining:read",
  "dining:write",
  "enquiries:read",
  "enquiries:read-pii",
  "enquiries:write",
  "enquiries:assign",
  "enquiries:notes",
  "enquiries:follow-ups",
  "enquiries:reports",
  "enquiries:export",
  "content:read",
  "content:write",
  "content:approve",
  "content:publish",
] as const;

export type AdminPermission = (typeof PERMISSIONS)[number];

const rolePermissions: Record<UserRole, readonly AdminPermission[]> = {
  OWNER: PERMISSIONS,
  EDITOR: [
    "rooms:read",
    "rooms:write",
    "events:read",
    "events:write",
    "reviews:read",
    "media:write",
    "dining:read",
    "dining:write",
    "content:read",
    "content:write",
  ],
  REVIEW_MODERATOR: ["reviews:read", "reviews:moderate"],
  /**
   * Shared enquiry inbox; no assign/reports/export, settings, or content administration.
   * Owner approval required before assigning this role to production accounts.
   */
  GUEST_RELATIONS: [
    "enquiries:read",
    "enquiries:read-pii",
    "enquiries:write",
    "enquiries:notes",
    "enquiries:follow-ups",
  ],
};

export function roleHasPermission(role: UserRole, permission: AdminPermission): boolean {
  return rolePermissions[role].includes(permission);
}
