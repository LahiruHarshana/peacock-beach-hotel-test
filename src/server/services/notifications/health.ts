import "server-only";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import { NOTIFICATION_WORKER_LEASE_MS } from "@/server/services/notifications/process";
import { listDeliveryChannelStates } from "@/server/services/notifications/delivery";

export async function loadNotificationSystemHealth() {
  const db = await getDb();
  const now = Date.now();
  const [pending, processing, failed, dead, oldest, heartbeat] = await Promise.all([
    db.collection(COLLECTIONS.notificationEvents).countDocuments({ processingStatus: "PENDING" }),
    db.collection(COLLECTIONS.notificationEvents).countDocuments({ processingStatus: "PROCESSING" }),
    db.collection(COLLECTIONS.notificationEvents).countDocuments({ processingStatus: "FAILED" }),
    db.collection(COLLECTIONS.notificationEvents).countDocuments({ processingStatus: "DEAD" }),
    db
      .collection(COLLECTIONS.notificationEvents)
      .find({ processingStatus: { $in: ["PENDING", "FAILED"] } })
      .sort({ createdAt: 1 })
      .limit(1)
      .toArray(),
    db.collection(COLLECTIONS.notificationProcessorState).findOne({ key: "heartbeat" }),
  ]);
  const oldestAgeMs =
    oldest[0]?.createdAt instanceof Date ? now - oldest[0].createdAt.getTime() : null;
  const lastHeartbeat = heartbeat?.lastHeartbeatAt ? new Date(heartbeat.lastHeartbeatAt) : null;
  const heartbeatStale =
    !lastHeartbeat || now - lastHeartbeat.getTime() > NOTIFICATION_WORKER_LEASE_MS * 3;
  return {
    queues: { pending, processing, failed, dead },
    oldestPendingAgeMs: oldestAgeMs,
    processor: {
      lastRunAt: heartbeat?.lastRunAt ?? null,
      lastSuccessAt: heartbeat?.lastSuccessAt ?? null,
      lastHeartbeatAt: heartbeat?.lastHeartbeatAt ?? null,
      lastBatchSize: heartbeat?.lastBatchSize ?? 0,
      workerStale: heartbeatStale,
      workerAvailable: Boolean(lastHeartbeat) && !heartbeatStale,
    },
    deliveryChannels: listDeliveryChannelStates(),
  };
}