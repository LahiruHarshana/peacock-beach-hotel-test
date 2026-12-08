import "server-only";
import { getEnv } from "@/lib/env";
import { isAllowedOrigin } from "@/lib/security/origin";
import { AuthError } from "@/lib/auth/errors";
import {
  type MediaOperationalPermission,
  roleHasMediaPermission,
} from "@/lib/auth/media-permission-policy";
import { getAdminSessionUser, type AdminSessionUser } from "@/lib/auth/session";

export type { MediaOperationalPermission };
export { MEDIA_OPERATIONAL_PERMISSIONS, roleHasMediaPermission } from "@/lib/auth/media-permission-policy";

export async function requireMediaPermission(
  permission: MediaOperationalPermission,
  req?: Request,
): Promise<AdminSessionUser> {
  if (req && !isAllowedOrigin(req.headers.get("origin"), getEnv().APP_URL)) {
    throw new AuthError("FORBIDDEN", "Cross-origin request rejected.");
  }
  const user = await getAdminSessionUser();
  if (!user) throw new AuthError("UNAUTHORIZED", "Authentication required.");
  if (!roleHasMediaPermission(user.role, permission)) {
    throw new AuthError("FORBIDDEN", "You do not have permission for this action.");
  }
  return user;
}