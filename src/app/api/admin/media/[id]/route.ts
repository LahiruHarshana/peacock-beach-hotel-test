import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission, roleHasMediaPermission } from "@/lib/auth/media-permissions";
import { getMediaAssetByKey, updateMediaMetadata } from "@/server/repositories/media";
import { inspectMediaUsage } from "@/server/services/media-usage";
import { recordMediaActivity } from "@/server/repositories/media-activities";

const patchSchema = z
  .object({
    version: z.number().int().min(1),
    displayName: z.string().trim().max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
    collectionIds: z.array(z.string().trim().min(1)).max(12).optional(),
    altText: z.object({ en: z.string().max(200).optional(), ru: z.string().max(200).optional() }).optional(),
  })
  .strict();

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireMediaPermission("media:read", req);
    const { id } = await context.params;
    const asset = await getMediaAssetByKey(decodeURIComponent(id));
    const usage =
      roleHasMediaPermission(user.role, "media:usage:read") ||
      roleHasMediaPermission(user.role, "media:read")
        ? await inspectMediaUsage(String(asset.publicId))
        : null;
    return jsonSuccess({ asset: { ...asset, id: String(asset._id) }, usage }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireMediaPermission("media:metadata:write", req);
    const { id } = await context.params;
    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check metadata fields.", requestId, 422);
    const saved = await updateMediaMetadata({
      id: decodeURIComponent(id),
      actorId: user.id,
      ...parsed.data,
    });
    await recordMediaActivity({
      assetId: String(saved._id ?? saved.publicId),
      publicId: String(saved.publicId),
      action: "media.metadata",
      actorId: user.id,
    });
    return jsonSuccess({ asset: { ...saved, id: String(saved._id) } }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}