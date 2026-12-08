import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { loadContentAnalytics } from "@/server/services/analytics/content";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAnalyticsModule("content", req);
    const snapshot = await loadContentAnalytics();
    return jsonSuccess(snapshot, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}