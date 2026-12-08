import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import { runMediaBulkAction } from "@/server/services/media-bulk";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add_tags"),
    assetIds: z.array(z.string().min(1)).min(1).max(50),
    tags: z.array(z.string().trim().min(1).max(40)).min(1).max(20),
  }),
  z.object({
    action: z.literal("remove_tags"),
    assetIds: z.array(z.string().min(1)).min(1).max(50),
    tags: z.array(z.string().trim().min(1).max(40)).min(1).max(20),
  }),
  z.object({
    action: z.literal("assign_collection"),
    assetIds: z.array(z.string().min(1)).min(1).max(50),
    collectionId: z.string().min(1),
  }),
  z.object({
    action: z.literal("remove_collection"),
    assetIds: z.array(z.string().min(1)).min(1).max(50),
    collectionId: z.string().min(1),
  }),
  z.object({
    action: z.literal("archive"),
    items: z.array(z.object({ id: z.string().min(1), version: z.number().int().min(1) })).min(1).max(50),
  }),
  z.object({
    action: z.literal("restore"),
    items: z.array(z.object({ id: z.string().min(1), version: z.number().int().min(1) })).min(1).max(50),
  }),
]);

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireMediaPermission("media:metadata:write", req);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check bulk action payload.", requestId, 422);
    const needsCollections =
      parsed.data.action === "assign_collection" || parsed.data.action === "remove_collection";
    if (needsCollections && user.role) {
      const { roleHasMediaPermission } = await import("@/lib/auth/media-permissions");
      if (!roleHasMediaPermission(user.role, "media:collections:manage")) {
        return jsonError("FORBIDDEN", "Collection management required.", requestId, 403);
      }
    }
    if (parsed.data.action === "archive") await requireMediaPermission("media:archive", req);
    if (parsed.data.action === "restore") await requireMediaPermission("media:restore", req);
    const result = await runMediaBulkAction({ ...parsed.data, actorId: user.id, requestId });
    return jsonSuccess(result, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}