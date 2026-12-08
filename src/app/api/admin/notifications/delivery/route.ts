import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import type { NotificationDeliveryAttemptDoc } from "@/lib/notifications/types";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("notifications:delivery:read", req);
    const url = new URL(req.url);
    const page = Math.max(1, Number(url.searchParams.get("page") ?? "1"));
    const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") ?? "25")));
    const db = await getDb();
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      db
        .collection<NotificationDeliveryAttemptDoc>(COLLECTIONS.notificationDeliveryAttempts)
        .find({})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .toArray(),
      db.collection(COLLECTIONS.notificationDeliveryAttempts).countDocuments({}),
    ]);
    return jsonSuccess(
      {
        items: items.map((row) => ({
          id: String(row._id),
          eventId: row.eventId,
          notificationId: row.notificationId,
          recipientId: row.recipientId,
          channel: row.channel,
          status: row.status,
          attemptCount: row.attemptCount,
          createdAt: row.createdAt.toISOString(),
          lastAttemptAt: row.lastAttemptAt?.toISOString() ?? null,
          nextRetryAt: row.nextRetryAt?.toISOString() ?? null,
          providerResponse: row.providerResponse ?? null,
          failureReason: row.failureReason ?? null,
        })),
        page,
        pageSize,
        total,
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}