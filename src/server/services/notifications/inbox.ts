import "server-only";
import { ObjectId, type Document, type Filter } from "mongodb";
import { DomainError } from "@/lib/errors/api";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import type { NotificationInboxDoc } from "@/lib/notifications/types";
import type { UserRole } from "@/lib/auth/roles";
import { recipientMayViewEntity } from "@/server/services/notifications/recipients";

export function sanitizeNotification(doc: NotificationInboxDoc, mayViewEntity: boolean) {
  const restricted = !mayViewEntity;
  return {
    id: String(doc._id),
    eventId: doc.eventId,
    eventType: doc.eventType,
    category: doc.category,
    priority: doc.priority,
    title: restricted ? "Notification (restricted)" : doc.title,
    message: restricted
      ? "You no longer have access to the related record. Contact an administrator if you believe this is an error."
      : doc.message,
    sourceModule: doc.sourceModule,
    createdAt: doc.createdAt.toISOString(),
    readAt: doc.readAt?.toISOString() ?? null,
    archivedAt: doc.archivedAt?.toISOString() ?? null,
    entityReference: mayViewEntity
      ? doc.entityReference
      : { entityType: doc.entityReference.entityType, entityId: null, deepLinkPath: undefined },
    entityAccessible: mayViewEntity,
  };
}

export async function getNotificationSummary(recipientId: string) {
  const db = await getDb();
  const unread = await db.collection(COLLECTIONS.notifications).countDocuments({
    recipientId,
    readAt: null,
    archivedAt: null,
  });
  const latest = await db
    .collection<NotificationInboxDoc>(COLLECTIONS.notifications)
    .find({ recipientId, archivedAt: null })
    .sort({ createdAt: -1 })
    .limit(8)
    .toArray();
  return { unread, preview: latest };
}

export async function listNotifications(input: {
  recipientId: string;
  role: UserRole;
  page: number;
  pageSize: number;
  status: "all" | "unread" | "read" | "archived";
  category?: string;
  priority?: string;
  q?: string;
  from?: string;
  to?: string;
}) {
  const db = await getDb();
  const filter: Filter<NotificationInboxDoc> & Record<string, unknown> = { recipientId: input.recipientId };
  if (input.status === "unread") {
    filter.readAt = null;
    filter.archivedAt = null;
  } else if (input.status === "read") {
    filter.readAt = { $ne: null };
    filter.archivedAt = null;
  } else if (input.status === "archived") {
    filter.archivedAt = { $ne: null };
  } else {
    filter.archivedAt = null;
  }
  if (input.category && input.category !== "ALL") filter.category = input.category as NotificationInboxDoc["category"];
  if (input.priority && input.priority !== "ALL") filter.priority = input.priority as NotificationInboxDoc["priority"];
  if (input.from || input.to) {
    filter.createdAt = {};
    if (input.from) (filter.createdAt as Record<string, Date>).$gte = new Date(input.from);
    if (input.to) (filter.createdAt as Record<string, Date>).$lte = new Date(input.to);
  }
  if (input.q) {
    filter.$or = [
      { title: { $regex: input.q, $options: "i" } },
      { message: { $regex: input.q, $options: "i" } },
    ];
  }
  const skip = (input.page - 1) * input.pageSize;
  const [items, total] = await Promise.all([
    db.collection<NotificationInboxDoc>(COLLECTIONS.notifications).find(filter).sort({ createdAt: -1 }).skip(skip).limit(input.pageSize).toArray(),
    db.collection(COLLECTIONS.notifications).countDocuments(filter as Filter<Document>),
  ]);
  const sanitized = await Promise.all(
    items.map(async (doc) => {
      const mayView = await recipientMayViewEntity(
        input.recipientId,
        input.role,
        doc.entityReference.entityType,
        doc.entityReference.entityId,
      );
      return sanitizeNotification(doc, mayView);
    }),
  );
  return { items: sanitized, total, page: input.page, pageSize: input.pageSize };
}

export async function getNotificationForRecipient(id: string, recipientId: string, role: UserRole) {
  const db = await getDb();
  if (!ObjectId.isValid(id)) throw new DomainError("NOT_FOUND", "Notification not found.", 404);
  const doc = await db.collection<NotificationInboxDoc>(COLLECTIONS.notifications).findOne({
    _id: new ObjectId(id),
    recipientId,
  });
  if (!doc) throw new DomainError("NOT_FOUND", "Notification not found.", 404);
  const mayView = await recipientMayViewEntity(
    recipientId,
    role,
    doc.entityReference.entityType,
    doc.entityReference.entityId,
  );
  return sanitizeNotification(doc, mayView);
}

export async function patchNotification(
  id: string,
  recipientId: string,
  patch: { read?: boolean; archived?: boolean },
) {
  const db = await getDb();
  if (!ObjectId.isValid(id)) throw new DomainError("NOT_FOUND", "Notification not found.", 404);
  const update: Record<string, Date | null> = {};
  if (patch.read === true) update.readAt = new Date();
  if (patch.read === false) update.readAt = null;
  if (patch.archived === true) update.archivedAt = new Date();
  if (patch.archived === false) update.archivedAt = null;
  const updated = await db.collection<NotificationInboxDoc>(COLLECTIONS.notifications).findOneAndUpdate(
    { _id: new ObjectId(id), recipientId },
    { $set: update },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("NOT_FOUND", "Notification not found.", 404);
  return updated;
}

export async function markAllNotificationsRead(recipientId: string) {
  const db = await getDb();
  const now = new Date();
  const result = await db.collection(COLLECTIONS.notifications).updateMany(
    { recipientId, readAt: null, archivedAt: null },
    { $set: { readAt: now } },
  );
  return { updated: result.modifiedCount };
}

export async function bulkNotificationAction(
  recipientId: string,
  ids: string[],
  action: "read" | "unread" | "archive" | "restore",
) {
  const objectIds = ids.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
  if (!objectIds.length) throw new DomainError("VALIDATION_ERROR", "No valid notification ids.", 422);
  const db = await getDb();
  const now = new Date();
  const set =
    action === "read"
      ? { readAt: now }
      : action === "unread"
        ? { readAt: null }
        : action === "archive"
          ? { archivedAt: now }
          : { archivedAt: null };
  const result = await db.collection(COLLECTIONS.notifications).updateMany(
    { recipientId, _id: { $in: objectIds } },
    { $set: set },
  );
  return { updated: result.modifiedCount };
}