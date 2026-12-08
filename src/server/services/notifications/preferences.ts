import "server-only";
import { ObjectId } from "mongodb";
import { DomainError } from "@/lib/errors/api";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import type { NotificationPreferenceDoc } from "@/lib/notifications/types";

export async function getOrCreateNotificationPreferences(userId: string): Promise<NotificationPreferenceDoc> {
  const db = await getDb();
  const existing = await db.collection<NotificationPreferenceDoc>(COLLECTIONS.notificationPreferences).findOne({ userId });
  if (existing) return existing;
  const now = new Date();
  const doc: NotificationPreferenceDoc = {
    _id: new ObjectId(),
    userId,
    version: 1,
    categories: {},
    events: {},
    quietHours: null,
    updatedAt: now,
  };
  await db.collection(COLLECTIONS.notificationPreferences).insertOne(doc);
  return doc;
}

export async function patchNotificationPreferences(input: {
  userId: string;
  version: number;
  categories?: NotificationPreferenceDoc["categories"];
  events?: NotificationPreferenceDoc["events"];
  quietHours?: NotificationPreferenceDoc["quietHours"];
}) {
  if (input.categories?.security && input.categories.security.inApp === false) {
    throw new DomainError("FORBIDDEN", "Security notification category cannot be disabled.", 403);
  }
  const db = await getDb();
  const updated = await db.collection<NotificationPreferenceDoc>(COLLECTIONS.notificationPreferences).findOneAndUpdate(
    { userId: input.userId, version: input.version },
    {
      $set: {
        ...(input.categories ? { categories: input.categories } : {}),
        ...(input.events ? { events: input.events } : {}),
        ...(input.quietHours !== undefined ? { quietHours: input.quietHours } : {}),
        updatedAt: new Date(),
      },
      $inc: { version: 1 },
    },
    { returnDocument: "after" },
  );
  if (!updated) throw new DomainError("CONFLICT", "Preferences were updated elsewhere.", 409);
  return updated;
}