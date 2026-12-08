import type { AdminPermission } from "@/lib/auth/roles";
import { roleHasPermission, type UserRole } from "@/lib/auth/roles";
import { roleHasDiningPermission } from "@/lib/auth/dining-permission-policy";

export type AnalyticsModule =
  | "executive"
  | "enquiries"
  | "restaurant"
  | "content"
  | "media"
  | "website"
  | "security";

const MODULE_PERMISSION: Record<AnalyticsModule, AdminPermission> = {
  executive: "analytics:executive",
  enquiries: "analytics:enquiries",
  restaurant: "analytics:restaurant",
  content: "analytics:content",
  media: "analytics:media",
  website: "analytics:website",
  security: "analytics:security",
};

const MODULE_UNDERLYING: Partial<Record<AnalyticsModule, AdminPermission>> = {
  enquiries: "enquiries:reports",
  restaurant: "dining:reports",
  content: "content:read",
  media: "media:reports",
  security: "staff:security:read",
};

export function roleHasAnalyticsModule(role: UserRole, module: AnalyticsModule): boolean {
  const perm = MODULE_PERMISSION[module];
  if (!roleHasPermission(role, "analytics:read") && !roleHasPermission(role, perm)) return false;
  if (!roleHasPermission(role, perm)) return false;
  const underlying = MODULE_UNDERLYING[module];
  if (!underlying) return true;
  if (module === "restaurant") return roleHasDiningPermission(role, "dining:reports");
  return roleHasPermission(role, underlying);
}