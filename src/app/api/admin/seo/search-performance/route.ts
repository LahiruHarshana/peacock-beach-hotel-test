import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireSeoRead } from "@/lib/auth/analytics-permissions";
import { loadSearchConsoleStatus } from "@/server/services/seo-admin";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireSeoRead(req);
    return jsonSuccess(loadSearchConsoleStatus(), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}