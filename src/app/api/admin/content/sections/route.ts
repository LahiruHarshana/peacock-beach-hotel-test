import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { CONTENT_STUDIO_SECTIONS } from "@/lib/content/cms-sections";

export async function GET() {
  const requestId = getRequestId();
  try {
    const user = await getAdminSessionUser();
    if (!user) throw new Error("UNAUTHORIZED");
    const sections = CONTENT_STUDIO_SECTIONS.filter((section) =>
      roleHasPermission(user.role, section.readPermission),
    );
    return jsonSuccess({ sections }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}