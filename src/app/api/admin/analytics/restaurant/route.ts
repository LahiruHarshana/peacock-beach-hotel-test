import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { parseAnalyticsRange } from "@/lib/analytics/query";
import { getRestaurantReports } from "@/server/services/dining-operations";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAnalyticsModule("restaurant", req);
    const range = parseAnalyticsRange(new URL(req.url).searchParams);
    const snapshot = await getRestaurantReports(range.from, range.to);
    return jsonSuccess({ range, snapshot }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}