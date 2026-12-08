import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { notificationListQuerySchema } from "@/lib/validation/notifications";
import { listNotifications } from "@/server/services/notifications/inbox";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("notifications:read-own", req);
    const params = Object.fromEntries(new URL(req.url).searchParams);
    const query = notificationListQuerySchema.parse(params);
    const data = await listNotifications({
      recipientId: user.id,
      role: user.role,
      page: query.page,
      pageSize: query.pageSize,
      status: query.status,
      category: query.category,
      priority: query.priority,
      q: query.q,
      from: query.from,
      to: query.to,
    });
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}