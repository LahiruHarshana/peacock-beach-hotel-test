import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import { getMediaOverviewMetrics } from "@/server/services/media-dam";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireMediaPermission("media:read", req);
    return jsonSuccess(await getMediaOverviewMetrics(), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}