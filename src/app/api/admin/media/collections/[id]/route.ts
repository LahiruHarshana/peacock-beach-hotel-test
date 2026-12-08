import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import {
  countAssetsInCollection,
  deleteMediaCollection,
  getMediaCollectionById,
  updateMediaCollection,
} from "@/server/repositories/media-collections";
import { listMediaAssetsQuery } from "@/server/repositories/media";
import { recordMediaActivity } from "@/server/repositories/media-activities";

const patchSchema = z
  .object({
    version: z.number().int().min(1),
    name: z.string().trim().min(1).max(80).optional(),
    description: z.string().trim().max(500).optional(),
  })
  .strict();

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    await requireMediaPermission("media:read", req);
    const { id } = await context.params;
    const collection = await getMediaCollectionById(id);
    if (!collection) return jsonError("NOT_FOUND", "Collection not found.", requestId, 404);
    const page = Number(new URL(req.url).searchParams.get("page") ?? "1");
    const { items, total, pageSize } = await listMediaAssetsQuery({ page, pageSize: 24, collectionId: id });
    return jsonSuccess(
      {
        collection: { ...collection, id: String(collection._id), assetCount: await countAssetsInCollection(id) },
        assets: items.map((row) => ({ ...row, id: String(row._id) })),
        total,
        page,
        pageSize,
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireMediaPermission("media:collections:manage", req);
    const { id } = await context.params;
    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check collection fields.", requestId, 422);
    const saved = await updateMediaCollection({ id, actorId: user.id, ...parsed.data });
    await recordMediaActivity({
      assetId: id,
      publicId: saved.slug,
      action: "media.collection.update",
      actorId: user.id,
    });
    return jsonSuccess({ collection: { ...saved, id: String(saved._id) } }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireMediaPermission("media:collections:manage", req);
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const version = Number((body as { version?: number }).version);
    if (!Number.isFinite(version)) return jsonError("VALIDATION_ERROR", "version required.", requestId, 422);
    await deleteMediaCollection({ id, version });
    await recordMediaActivity({
      assetId: id,
      publicId: id,
      action: "media.collection.delete",
      actorId: user.id,
    });
    return jsonSuccess({ deleted: id }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}