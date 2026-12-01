import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { inspectMediaUsage } from "@/server/services/media-usage";

const querySchema = z.object({ publicId: z.string().min(1).max(200) });

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("media:write");
    const url = new URL(req.url);
    const parsed = querySchema.safeParse({ publicId: url.searchParams.get("publicId") ?? "" });
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "publicId is required.", requestId, 422);
    }
    const report = await inspectMediaUsage(parsed.data.publicId);
    return jsonSuccess(report, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}