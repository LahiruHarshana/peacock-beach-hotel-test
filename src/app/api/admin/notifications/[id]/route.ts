import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { notificationPatchSchema } from "@/lib/validation/notifications";
import { getNotificationForRecipient, patchNotification } from "@/server/services/notifications/inbox";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("notifications:read-own", req);
    const { id } = await params;
    const data = await getNotificationForRecipient(id, user.id, user.role);
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function PATCH(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("notifications:read-own", req);
    const { id } = await params;
    const body = notificationPatchSchema.parse(await req.json());
    await patchNotification(id, user.id, body);
    const data = await getNotificationForRecipient(id, user.id, user.role);
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}