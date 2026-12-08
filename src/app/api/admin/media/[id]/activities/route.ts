import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import { getMediaAssetByKey } from "@/server/repositories/media";
import { listMediaActivities } from "@/server/repositories/media-activities";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    await requireMediaPermission("media:read", req);
    const { id } = await context.params;
    const limit = Math.min(Number(new URL(req.url).searchParams.get("limit") ?? "50"), 100);
    const asset = await getMediaAssetByKey(decodeURIComponent(id));
    const items = await listMediaActivities(String(asset.publicId), limit);
    return jsonSuccess(
      {
        items: items.map((row) => ({
          id: String(row._id),
          action: row.action,
          actorId: row.actorId,
          at: row.at.toISOString(),
          previousState: row.previousState,
          newState: row.newState,
          metadata: row.metadata,
        })),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}