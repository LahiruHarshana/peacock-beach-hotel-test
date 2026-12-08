import { PERMISSIONS, ROLES, type UserRole, roleHasPermission } from "@/lib/auth/roles";

const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  OWNER: "Full hotel administration including staff and security.",
  EDITOR: "Content editing for rooms, events, and website drafts.",
  REVIEW_MODERATOR: "Guest review moderation.",
  GUEST_RELATIONS: "CRM enquiry inbox and follow-ups.",
  RESTAURANT_MANAGER: "Full restaurant operations and menu.",
  RESTAURANT_HOST: "Reservations, seating, and waitlist.",
  RESTAURANT_KITCHEN: "Kitchen display and preparation status.",
  RESTAURANT_SERVICE: "Table service and staff orders.",
};

export function buildRolePermissionMatrix() {
  return ROLES.map((role) => ({
    role,
    description: ROLE_DESCRIPTIONS[role],
    permissions: PERMISSIONS.filter((permission) => roleHasPermission(role, permission)),
  }));
}