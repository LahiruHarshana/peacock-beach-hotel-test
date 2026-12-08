import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { parseAnalyticsRange } from "@/lib/analytics/query";
import { loadEnquiryReports } from "@/server/queries/enquiry-reports";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAnalyticsModule("enquiries", req);
    const range = parseAnalyticsRange(new URL(req.url).searchParams);
    const snapshot = await loadEnquiryReports(range.from, range.to);
    return jsonSuccess({ range, snapshot }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}