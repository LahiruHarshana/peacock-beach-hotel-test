import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { parseAnalyticsRange } from "@/lib/analytics/query";
import { loadExecutiveOverview } from "@/server/services/analytics/overview";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAnalyticsModule("executive", req);
    const range = parseAnalyticsRange(new URL(req.url).searchParams);
    const overview = await loadExecutiveOverview(user.role, range);
    return jsonSuccess(overview, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}