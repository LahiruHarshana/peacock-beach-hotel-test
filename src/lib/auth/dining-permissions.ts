import "server-only";
import { getEnv } from "@/lib/env";
import { isAllowedOrigin } from "@/lib/security/origin";
import { AuthError } from "@/lib/auth/errors";
import {
  type DiningOperationalPermission,
  roleHasDiningPermission,
} from "@/lib/auth/dining-permission-policy";
import { getAdminSessionUser, type AdminSessionUser } from "@/lib/auth/session";

export type { DiningOperationalPermission };
export { DINING_OPERATIONAL_PERMISSIONS, roleHasDiningPermission } from "@/lib/auth/dining-permission-policy";

export async function requireDiningAnyPermission(
  permissions: DiningOperationalPermission[],
  req?: Request,
): Promise<AdminSessionUser> {
  if (req && !isAllowedOrigin(req.headers.get("origin"), getEnv().APP_URL)) {
    throw new AuthError("FORBIDDEN", "Cross-origin request rejected.");
  }
  const user = await getAdminSessionUser();
  if (!user) throw new AuthError("UNAUTHORIZED", "Authentication required.");
  if (permissions.some((permission) => roleHasDiningPermission(user.role, permission))) return user;
  throw new AuthError("FORBIDDEN", "You do not have permission for this action.");
}

export async function requireDiningPermission(
  permission: DiningOperationalPermission,
  req?: Request,
): Promise<AdminSessionUser> {
  if (req && !isAllowedOrigin(req.headers.get("origin"), getEnv().APP_URL)) {
    throw new AuthError("FORBIDDEN", "Cross-origin request rejected.");
  }
  const user = await getAdminSessionUser();
  if (!user) throw new AuthError("UNAUTHORIZED", "Authentication required.");
  if (!roleHasDiningPermission(user.role, permission)) {
    throw new AuthError("FORBIDDEN", "You do not have permission for this action.");
  }
  return user;
}