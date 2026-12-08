import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { getMediaOverviewMetrics } from "@/server/services/media-dam";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAnalyticsModule("media", req);
    const metrics = await getMediaOverviewMetrics();
    return jsonSuccess(metrics, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}