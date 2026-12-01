import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { getAdminSessionUser } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { sectionById } from "@/lib/content/cms-sections";
import type { ContentStudioSectionId } from "@/lib/content/cms-types";
import { listWebsiteMediaSlotsForAdmin } from "@/server/repositories/website-media-slots";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await getAdminSessionUser();
    if (!user) throw new Error("UNAUTHORIZED");
    const section = new URL(req.url).searchParams.get("section") as ContentStudioSectionId | null;
    if (section) {
      const def = sectionById(section);
      if (!def || !roleHasPermission(user.role, def.readPermission)) {
        return jsonError("FORBIDDEN", "Not allowed for this section.", requestId, 403);
      }
    } else if (!roleHasPermission(user.role, "content:read")) {
      return jsonError("FORBIDDEN", "content:read required.", requestId, 403);
    }
    const items = await listWebsiteMediaSlotsForAdmin(section ?? undefined);
    return jsonSuccess({ items, count: items.length }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}