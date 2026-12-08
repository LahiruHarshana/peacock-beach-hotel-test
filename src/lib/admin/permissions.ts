import { roleHasPermission, type AdminPermission, type UserRole } from "@/lib/auth/roles";
import { roleHasDiningPermission } from "@/lib/auth/dining-permission-policy";
import { ADMIN_NAV_GROUPS, flattenNavItems, type AdminNavGroup, type AdminNavItem } from "@/lib/admin/navigation";

function navItemAllowed(role: UserRole, permission?: AdminPermission) {
  if (!permission) return true;
  if (permission === "dining:read") return roleHasDiningPermission(role, "dining:reservations:read");
  if (permission === "dining:write") return roleHasDiningPermission(role, "dining:seating:manage");
  return roleHasPermission(role, permission);
}

export function filterNavGroups(role: UserRole): AdminNavGroup[] {
  return ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => navItemAllowed(role, item.permission)),
  })).filter((group) => group.items.length > 0);
}

export function filterNavItems(role: UserRole): AdminNavItem[] {
  return flattenNavItems(ADMIN_NAV_GROUPS).filter((item) => navItemAllowed(role, item.permission));
}

export function hasPermission(role: UserRole, permission: AdminPermission): boolean {
  return roleHasPermission(role, permission);
}