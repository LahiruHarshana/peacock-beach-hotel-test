import { roleHasPermission, type AdminPermission, type UserRole } from "@/lib/auth/roles";
import { ADMIN_NAV_GROUPS, flattenNavItems, type AdminNavGroup, type AdminNavItem } from "@/lib/admin/navigation";

export function filterNavGroups(role: UserRole): AdminNavGroup[] {
  return ADMIN_NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || roleHasPermission(role, item.permission)),
  })).filter((group) => group.items.length > 0);
}

export function filterNavItems(role: UserRole): AdminNavItem[] {
  return flattenNavItems(ADMIN_NAV_GROUPS).filter(
    (item) => !item.permission || roleHasPermission(role, item.permission),
  );
}

export function hasPermission(role: UserRole, permission: AdminPermission): boolean {
  return roleHasPermission(role, permission);
}