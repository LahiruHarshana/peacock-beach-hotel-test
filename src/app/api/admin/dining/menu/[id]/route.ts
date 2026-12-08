import { updateMenuItemSchema } from "@/lib/validation/dining";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { updateMenuItem } from "@/server/repositories/dining";
import { runDirectEditWithRevision } from "@/server/services/direct-edit-with-revision";
import { assertRegisteredMediaActiveForReference } from "@/lib/media/media-reference-guard";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("dining:write", req);
    const { id } = await context.params;
    const parsed = updateMenuItemSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check the menu item.", requestId, 422);
    let savedVersion = parsed.data.version;
    let savedPublished = false;
    let summaryEn = parsed.data.name?.en ?? "Menu item";
    await runDirectEditWithRevision({
      entityKey: `menu:${id}`,
      actorId: user.id,
      summary: `menu.update ${id}`,
      mutate: async (session) => {
        if (parsed.data.image) await assertRegisteredMediaActiveForReference([parsed.data.image], { session });
        const saved = await updateMenuItem(id, parsed.data, session);
        savedVersion = saved.version;
        savedPublished = saved.published;
        summaryEn = saved.name.en;
      },
      audit: {
        actorId: user.id,
        action: "dining.menu.update",
        targetType: "menu_item",
        targetId: id,
        requestId,
        summary: summaryEn,
      },
    });
    return jsonSuccess({ id, version: savedVersion, published: savedPublished }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}
