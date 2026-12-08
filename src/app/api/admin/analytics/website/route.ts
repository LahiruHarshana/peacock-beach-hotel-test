import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { loadWebsiteAnalyticsStatus } from "@/server/services/seo-admin";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAnalyticsModule("website", req);
    return jsonSuccess(loadWebsiteAnalyticsStatus(), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}