import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { getStaffOverviewMetrics } from "@/server/services/staff-admin";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireStaffPermission("staff:read", req);
    return jsonSuccess(await getStaffOverviewMetrics(), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}