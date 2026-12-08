import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { parseAnalyticsRange } from "@/lib/analytics/query";
import { loadSecurityAnalytics } from "@/server/services/analytics/security";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAnalyticsModule("security", req);
    const range = parseAnalyticsRange(new URL(req.url).searchParams);
    const snapshot = await loadSecurityAnalytics(range.from, range.to);
    return jsonSuccess(snapshot, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}