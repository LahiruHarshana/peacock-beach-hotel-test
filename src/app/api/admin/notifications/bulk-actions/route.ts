import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { notificationBulkSchema } from "@/lib/validation/notifications";
import { bulkNotificationAction } from "@/server/services/notifications/inbox";

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("notifications:read-own", req);
    const body = notificationBulkSchema.parse(await req.json());
    const data = await bulkNotificationAction(user.id, body.ids, body.action);
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}