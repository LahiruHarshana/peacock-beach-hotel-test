import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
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
        throw new Error("FORBIDDEN");
      }
    } else if (!roleHasPermission(user.role, "content:read")) {
      throw new Error("FORBIDDEN");
    }
    let items = await listWebsiteMediaSlotsForAdmin();
    if (section) {
      items = items.filter((slot) => {
        if (section === "media_archive") return false;
        const page = slot.page.toLowerCase();
        if (section === "homepage") return page.includes("home") || page === "multi";
        if (section === "about") return page.includes("about") || page === "multi";
        if (section === "rooms") return page.includes("room");
        if (section === "restaurant") return page.includes("restaurant") || slot.cloudinaryCategory === "restaurant";
        if (section === "events") return page.includes("event");
        if (section === "contact") return page.includes("contact") || page === "multi";
        return true;
      });
    }
    return jsonSuccess({ items, count: items.length }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}