import "server-only";
import type { ClientSession } from "mongodb";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type { WaitlistStatus } from "@/lib/dining/operational-types";

export type DiningWaitlistDoc = {
  _id: ObjectId;
  partySize: number;
  guestDisplayName?: string;
  notes?: string;
  status: WaitlistStatus;
  estimatedWaitMinutes?: number;
  tableId?: string;
  arrivedAt: Date;
  seatedAt?: Date;
  createdBy: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

function idOrThrow(id: string) {
  if (!ObjectId.isValid(id)) throw new DomainError("VALIDATION_ERROR", "Invalid waitlist id.", 400);
  return new ObjectId(id);
}

export async function listWaitlistQueue(activeOnly = true, session?: ClientSession) {
  const db = await getDb();
  const filter = activeOnly ? { status: { $in: ["WAITING", "NOTIFIED"] as WaitlistStatus[] } } : {};
  return db
    .collection<DiningWaitlistDoc>(COLLECTIONS.diningWaitlist)
    .find(filter, session ? { session } : undefined)
    .sort({ arrivedAt: 1 })
    .limit(100)
    .toArray();
}

export async function getWaitlistEntry(id: string) {
  const db = await getDb();
  return db.collection<DiningWaitlistDoc>(COLLECTIONS.diningWaitlist).findOne({ _id: idOrThrow(id) });
}

export async function countWaitingParties(session?: ClientSession) {
  const db = await getDb();
  return db.collection(COLLECTIONS.diningWaitlist).countDocuments(
    { status: { $in: ["WAITING", "NOTIFIED"] } },
    session ? { session } : undefined,
  );
}