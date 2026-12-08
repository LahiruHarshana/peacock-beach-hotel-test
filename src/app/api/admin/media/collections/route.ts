import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import {
  countAssetsInCollection,
  createMediaCollection,
  listMediaCollections,
} from "@/server/repositories/media-collections";
import { recordMediaActivity } from "@/server/repositories/media-activities";

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(500).optional(),
});

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireMediaPermission("media:read", req);
    const q = new URL(req.url).searchParams.get("q")?.trim().toLowerCase();
    const collections = await listMediaCollections();
    const filtered = q
      ? collections.filter(
          (row) => row.name.toLowerCase().includes(q) || row.slug.toLowerCase().includes(q),
        )
      : collections;
    const withCounts = await Promise.all(
      filtered.map(async (row) => ({
        ...row,
        id: String(row._id),
        assetCount: await countAssetsInCollection(String(row._id)),
      })),
    );
    return jsonSuccess({ items: withCounts }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireMediaPermission("media:collections:manage", req);
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check collection fields.", requestId, 422);
    const created = await createMediaCollection({ ...parsed.data, actorId: user.id });
    await recordMediaActivity({
      assetId: String(created._id),
      publicId: created.slug,
      action: "media.collection.create",
      actorId: user.id,
    });
    return jsonSuccess({ collection: { ...created, id: String(created._id) } }, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}