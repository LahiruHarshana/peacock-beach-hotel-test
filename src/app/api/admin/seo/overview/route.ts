import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireSeoRead } from "@/lib/auth/analytics-permissions";
import { loadSeoOverview } from "@/server/services/seo-admin";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireSeoRead(req);
    return jsonSuccess(await loadSeoOverview(), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}