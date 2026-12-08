import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import { restoreMediaAsset } from "@/server/services/media-dam";

const bodySchema = z.object({ version: z.number().int().min(1) }).strict();

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireMediaPermission("media:restore", req);
    const { id } = await context.params;
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Version required.", requestId, 422);
    const saved = await restoreMediaAsset({
      id: decodeURIComponent(id),
      version: parsed.data.version,
      actorId: user.id,
      requestId,
    });
    return jsonSuccess({ asset: { id: String(saved._id), version: saved.version, archiveStatus: saved.archiveStatus } }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}