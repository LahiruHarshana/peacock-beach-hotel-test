import "server-only";
import type { ClientSession } from "mongodb";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

export type DiningActivityDoc = {
  _id: ObjectId;
  entityType: "reservation" | "order" | "table_session" | "waitlist" | "table";
  entityId: string;
  action: string;
  previousState?: string;
  newState?: string;
  actorId: string;
  metadata?: Record<string, string | number | boolean | null>;
  at: Date;
};

export async function recordDiningActivity(
  input: Omit<DiningActivityDoc, "_id" | "at">,
  session?: ClientSession,
) {
  const db = await getDb();
  const collection =
    input.entityType === "order"
      ? COLLECTIONS.diningOrderActivities
      : COLLECTIONS.diningReservationActivities;
  await db.collection<DiningActivityDoc>(collection).insertOne(
    {
      _id: new ObjectId(),
      ...input,
      at: new Date(),
    },
    session ? { session } : undefined,
  );
}

export async function listDiningActivities(entityType: DiningActivityDoc["entityType"], entityId: string, limit = 50) {
  const db = await getDb();
  const collection =
    entityType === "order" ? COLLECTIONS.diningOrderActivities : COLLECTIONS.diningReservationActivities;
  return db
    .collection<DiningActivityDoc>(collection)
    .find({ entityType, entityId })
    .sort({ at: -1 })
    .limit(limit)
    .toArray();
}

export async function listRecentRestaurantActivities(limit = 30) {
  const db = await getDb();
  const [reservation, order] = await Promise.all([
    db.collection<DiningActivityDoc>(COLLECTIONS.diningReservationActivities).find({}).sort({ at: -1 }).limit(limit).toArray(),
    db.collection<DiningActivityDoc>(COLLECTIONS.diningOrderActivities).find({}).sort({ at: -1 }).limit(limit).toArray(),
  ]);
  return [...reservation, ...order].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, limit);
}