import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import { recordMediaActivity } from "@/server/repositories/media-activities";

const schema = z.object({
  checksum: z.string().min(8).max(128),
  note: z.string().trim().min(1).max(1000),
});

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireMediaPermission("media:read", req);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check review note.", requestId, 422);
    await recordMediaActivity({
      assetId: parsed.data.checksum,
      publicId: parsed.data.checksum,
      action: "media.duplicate.review",
      actorId: user.id,
      newState: parsed.data.note,
    });
    return jsonSuccess({ saved: true }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}