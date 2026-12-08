import "server-only";
import { randomUUID } from "node:crypto";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import { buildNotificationDeepLink } from "@/lib/notifications/deep-links";
import { getNotificationEventDefinition } from "@/lib/notifications/event-registry";
import type { NotificationEventDoc, NotificationInboxDoc } from "@/lib/notifications/types";
import { queueExternalDeliveryAttempts } from "@/server/services/notifications/delivery";
import { getEffectiveNotificationRule } from "@/server/services/notifications/effective-rule";
import { resolveNotificationRecipients } from "@/server/services/notifications/recipients";

export const NOTIFICATION_BATCH_SIZE = 25;
export const NOTIFICATION_WORKER_LEASE_MS = 60_000;
export const NOTIFICATION_MAX_ATTEMPTS = 8;

function backoffMs(attempt: number): number {
  const base = Math.min(60_000 * 2 ** attempt, 3_600_000);
  return base;
}

export async function claimNotificationEvents(workerId: string, now = new Date(), limit = NOTIFICATION_BATCH_SIZE) {
  const db = await getDb();
  const claimed: NotificationEventDoc[] = [];
  for (let i = 0; i < limit; i++) {
    const leaseUntil = new Date(now.getTime() + NOTIFICATION_WORKER_LEASE_MS);
    const updated = await db.collection<NotificationEventDoc>(COLLECTIONS.notificationEvents).findOneAndUpdate(
      {
        attemptCount: { $lt: NOTIFICATION_MAX_ATTEMPTS },
        $and: [
          { $or: [{ nextAttemptAt: null }, { nextAttemptAt: { $lte: now } }] },
          {
            $or: [
              {
                processingStatus: { $in: ["PENDING", "FAILED"] },
                $or: [{ claimedUntil: null }, { claimedUntil: { $lte: now } }],
              },
              {
                processingStatus: "PROCESSING",
                claimedUntil: { $lte: now },
              },
            ],
          },
        ],
      },
      {
        $set: {
          processingStatus: "PROCESSING",
          workerId,
          claimedUntil: leaseUntil,
          updatedAt: now,
        },
        $inc: { attemptCount: 1 },
      },
      { sort: { nextAttemptAt: 1, createdAt: 1 }, returnDocument: "after" },
    );
    if (!updated) break;
    claimed.push(updated);
  }
  return claimed;
}

async function finalizeEvent(
  event: NotificationEventDoc,
  workerId: string,
  status: "PROCESSED" | "FAILED" | "DEAD",
  error?: string,
) {
  const db = await getDb();
  const now = new Date();
  const nextAttempt =
    status === "FAILED" ? new Date(now.getTime() + backoffMs(event.attemptCount)) : event.nextAttemptAt;
  await db.collection(COLLECTIONS.notificationEvents).updateOne(
    {
      _id: event._id,
      workerId,
      processingStatus: "PROCESSING",
    },
    {
      $set: {
        processingStatus: status,
        processedAt: status === "PROCESSED" ? now : null,
        lastError: error ?? null,
        nextAttemptAt: status === "FAILED" ? nextAttempt : null,
        workerId: null,
        claimedUntil: null,
        updatedAt: now,
      },
    },
  );
}

export async function processClaimedNotificationEvent(event: NotificationEventDoc, workerId: string) {
  const def = getNotificationEventDefinition(event.eventType);
  if (!def) {
    await finalizeEvent(event, workerId, "DEAD", "Unknown event type");
    return { created: 0 };
  }
  try {
    const effectiveRule = await getEffectiveNotificationRule(event.eventType);
    if (effectiveRule && !effectiveRule.enabled && !def.mandatory) {
      await finalizeEvent(event, workerId, "PROCESSED");
      return { created: 0, skipped: "rule_disabled" as const };
    }
    const recipients = await resolveNotificationRecipients({
      def,
      entityType: event.entityType,
      entityId: event.entityId,
      actorId: event.actorId,
      payload: event.safePayload,
      rule: effectiveRule,
    });
    const title = def.titleTemplate(event.safePayload);
    const message = def.messageTemplate(event.safePayload);
    const priority = effectiveRule?.priority ?? def.defaultPriority;
    const deepLinkPath = buildNotificationDeepLink(event.entityType, event.entityId);
    const db = await getDb();
    let created = 0;
    for (const recipientId of recipients) {
      const inbox: NotificationInboxDoc = {
        _id: new ObjectId(),
        recipientId,
        eventId: event.eventId,
        eventType: event.eventType,
        category: def.category,
        priority,
        title,
        message,
        entityReference: {
          entityType: event.entityType,
          entityId: event.entityId,
          deepLinkPath,
        },
        sourceModule: def.sourceModule,
        createdAt: event.occurredAt,
        readAt: null,
        archivedAt: null,
      };
      try {
        await db.collection(COLLECTIONS.notifications).insertOne(inbox);
        created++;
        await queueExternalDeliveryAttempts({
          eventId: event.eventId,
          notificationId: String(inbox._id),
          recipientId,
          def,
          deliveryChannels: effectiveRule?.deliveryChannels,
        });
      } catch (error) {
        const code = typeof error === "object" && error && "code" in error ? Number((error as { code: number }).code) : NaN;
        if (code !== 11000) throw error;
      }
    }
    await finalizeEvent(event, workerId, "PROCESSED");
    return { created };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Processing failed";
    const dead = event.attemptCount >= NOTIFICATION_MAX_ATTEMPTS;
    await finalizeEvent(event, workerId, dead ? "DEAD" : "FAILED", msg);
    return { created: 0, error: msg };
  }
}

export async function processNotificationBatch(workerId?: string) {
  const leaseOwner = workerId ?? randomUUID();
  const now = new Date();
  const db = await getDb();
  await db.collection(COLLECTIONS.notificationProcessorState).updateOne(
    { key: "heartbeat" },
    { $set: { workerId: leaseOwner, lastRunAt: now, lastHeartbeatAt: now } },
    { upsert: true },
  );
  const claimed = await claimNotificationEvents(leaseOwner, now);
  let processed = 0;
  let notificationsCreated = 0;
  for (const event of claimed) {
    const result = await processClaimedNotificationEvent(event, leaseOwner);
    processed++;
    notificationsCreated += result.created;
  }
  await db.collection(COLLECTIONS.notificationProcessorState).updateOne(
    { key: "heartbeat" },
    { $set: { lastSuccessAt: now, lastBatchSize: claimed.length, lastNotificationsCreated: notificationsCreated } },
  );
  return { workerId: leaseOwner, claimed: claimed.length, processed, notificationsCreated };
}