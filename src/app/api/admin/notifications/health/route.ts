import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { loadNotificationSystemHealth } from "@/server/services/notifications/health";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("notifications:system:read", req);
    const data = await loadNotificationSystemHealth();
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}