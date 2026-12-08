import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { deleteMediaSchema } from "@/lib/validation/schemas";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import { destroyAsset } from "@/lib/media/cloudinary";
import { canDestroyAsset } from "@/lib/media/policy";
import { listMediaAssets, listMediaAssetsQuery, type MediaListQuery } from "@/server/repositories/media";
import { inspectMediaUsage } from "@/server/services/media-usage";
import { writeAuditLog } from "@/server/audit/write-audit-log";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireMediaPermission("media:read", req);
    const url = new URL(req.url);
    const hasQuery = [...url.searchParams.keys()].length > 0;
    if (!hasQuery) {
      const items = await listMediaAssets();
      return jsonSuccess({ items }, requestId);
    }
    const query: MediaListQuery = {
      page: Number(url.searchParams.get("page") ?? "1"),
      pageSize: Number(url.searchParams.get("pageSize") ?? "24"),
      q: url.searchParams.get("q") ?? undefined,
      resourceType: (url.searchParams.get("resourceType") as MediaListQuery["resourceType"]) ?? "ALL",
      collectionId: url.searchParams.get("collectionId") ?? undefined,
      tag: url.searchParams.get("tag") ?? undefined,
      protection: (url.searchParams.get("protection") as MediaListQuery["protection"]) ?? "ALL",
      archiveStatus: (url.searchParams.get("archiveStatus") as MediaListQuery["archiveStatus"]) ?? "ACTIVE",
    };
    const result = await listMediaAssetsQuery(query);
    return jsonSuccess(
      {
        items: result.items.map((row) => ({ ...row, id: String(row._id) })),
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function DELETE(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("media:write", req);
    const parsed = deleteMediaSchema.safeParse(await req.json());
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Invalid media deletion.", requestId, 422);
    }
    if (!canDestroyAsset(parsed.data.publicId)) {
      return jsonError("FORBIDDEN", "This asset is outside the active test namespace.", requestId, 403);
    }
    const usage = await inspectMediaUsage(parsed.data.publicId);
    if (!usage.deletionEligible) {
      return jsonError("CONFLICT", usage.blockReason ?? "This asset is still referenced.", requestId, 409);
    }
    await destroyAsset(parsed.data.publicId, "image");
    const db = await getDb();
    await db.collection(COLLECTIONS.mediaAssets).deleteOne({ publicId: parsed.data.publicId });
    await db.collection(COLLECTIONS.rooms).updateMany(
      {},
      { $pull: { images: { publicId: parsed.data.publicId } } } as never,
    );
    await db.collection(COLLECTIONS.events).updateMany(
      { "heroMedia.publicId": parsed.data.publicId },
      { $set: { heroMedia: null } },
    );
    await writeAuditLog({
      actorId: user.id,
      action: "media.delete",
      targetType: "media",
      targetId: parsed.data.publicId,
      requestId,
      summary: `Deleted test media ${parsed.data.publicId}`,
    });
    return jsonSuccess({ deleted: parsed.data.publicId }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}
