import "server-only";
import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongodb";
import { ObjectId } from "mongodb";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import { buildDeduplicationKey, validateSafePayload } from "@/lib/notifications/deduplication";
import { assertRegisteredEventType } from "@/lib/notifications/event-registry";
import type { NotificationEventDoc, SafeNotificationPayload } from "@/lib/notifications/types";

export type EmitNotificationEventInput = {
  eventType: string;
  entityType: string;
  entityId: string;
  actorId?: string | null;
  occurredAt?: Date;
  payload?: SafeNotificationPayload;
  deduplicationKey?: string;
};

export async function emitNotificationEvent(
  input: EmitNotificationEventInput,
  options?: { session?: ClientSession },
): Promise<NotificationEventDoc | null> {
  const def = assertRegisteredEventType(input.eventType);
  const db = await getDb();
  const now = input.occurredAt ?? new Date();
  const safePayload = validateSafePayload(input.payload ?? {});
  const deduplicationKey =
    input.deduplicationKey ??
    buildDeduplicationKey(def, input.entityId, input.actorId, safePayload.reminderWindow as string | undefined);

  const doc: NotificationEventDoc = {
    _id: new ObjectId(),
    eventId: randomUUID(),
    eventType: input.eventType,
    sourceModule: def.sourceModule,
    entityType: input.entityType,
    entityId: input.entityId,
    actorId: input.actorId ?? null,
    occurredAt: now,
    eventVersion: 1,
    deduplicationKey,
    safePayload,
    processingStatus: "PENDING",
    attemptCount: 0,
    nextAttemptAt: now,
    processedAt: null,
    lastError: null,
    workerId: null,
    claimedUntil: null,
    createdAt: now,
    updatedAt: now,
  };

  const insertOpts = options?.session ? { session: options.session } : undefined;
  const existing = await db.collection<NotificationEventDoc>(COLLECTIONS.notificationEvents).findOne(
    { deduplicationKey },
    insertOpts,
  );
  if (existing) return null;
  try {
    await db.collection<NotificationEventDoc>(COLLECTIONS.notificationEvents).insertOne(doc, insertOpts);
    return doc;
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? Number((error as { code: number }).code) : NaN;
    if (code === 11000) return null;
    throw error;
  }
}