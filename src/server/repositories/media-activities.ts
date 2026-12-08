import "server-only";
import type { ClientSession } from "mongodb";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

export type MediaActivityDoc = {
  _id?: ObjectId;
  assetId: string;
  publicId: string;
  action: string;
  actorId: string;
  previousState?: string;
  newState?: string;
  metadata?: Record<string, string | number | boolean | null>;
  at: Date;
};

export async function recordMediaActivity(input: Omit<MediaActivityDoc, "_id" | "at">, session?: ClientSession) {
  const db = await getDb();
  await db.collection<MediaActivityDoc>(COLLECTIONS.mediaActivities).insertOne(
    { ...input, at: new Date() },
    session ? { session } : undefined,
  );
}

export async function listMediaActivities(publicId: string, limit = 50) {
  const db = await getDb();
  return db
    .collection<MediaActivityDoc>(COLLECTIONS.mediaActivities)
    .find({ publicId })
    .sort({ at: -1 })
    .limit(Math.min(limit, 100))
    .toArray();
}