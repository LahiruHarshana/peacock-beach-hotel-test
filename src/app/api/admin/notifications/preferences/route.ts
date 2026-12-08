import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { notificationPreferencesPatchSchema } from "@/lib/validation/notifications";
import { getOrCreateNotificationPreferences, patchNotificationPreferences } from "@/server/services/notifications/preferences";
import { listDeliveryChannelStates } from "@/server/services/notifications/delivery";
import type { NotificationPreferenceDoc } from "@/lib/notifications/types";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("notifications:read-own", req);
    const prefs = await getOrCreateNotificationPreferences(user.id);
    return jsonSuccess(
      {
        version: prefs.version,
        categories: prefs.categories,
        events: prefs.events,
        quietHours: prefs.quietHours,
        deliveryChannels: listDeliveryChannelStates(),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function PATCH(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("notifications:preferences:write-own", req);
    const body = notificationPreferencesPatchSchema.parse(await req.json());
    const updated = await patchNotificationPreferences({
      userId: user.id,
      version: body.version,
      categories: body.categories as NotificationPreferenceDoc["categories"],
      events: body.events as NotificationPreferenceDoc["events"],
      quietHours: body.quietHours,
    });
    return jsonSuccess(
      { version: updated.version, categories: updated.categories, events: updated.events, quietHours: updated.quietHours },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}