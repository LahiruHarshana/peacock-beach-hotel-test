import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import type { StaffSecurityEventDoc } from "@/lib/staff/types";
import type { ClientSession } from "mongodb";

export async function recordStaffSecurityEvent(
  input: Omit<StaffSecurityEventDoc, "_id" | "at"> & { at?: Date },
  session?: ClientSession,
) {
  const db = await getDb();
  const doc: StaffSecurityEventDoc = {
    _id: new ObjectId(),
    at: input.at ?? new Date(),
    eventType: input.eventType,
    actorId: input.actorId,
    targetUserId: input.targetUserId,
    requestId: input.requestId,
    outcome: input.outcome,
    previousState: input.previousState,
    newState: input.newState,
    metadata: input.metadata,
  };
  await db.collection(COLLECTIONS.staffSecurityEvents).insertOne(doc, session ? { session } : undefined);
  return doc;
}

export async function listStaffSecurityEvents(input: {
  page: number;
  pageSize: number;
  targetUserId?: string;
  eventType?: string;
}) {
  const db = await getDb();
  const filter: Record<string, unknown> = {};
  if (input.targetUserId) filter.targetUserId = input.targetUserId;
  if (input.eventType) filter.eventType = input.eventType;
  const skip = (input.page - 1) * input.pageSize;
  const [rows, total] = await Promise.all([
    db
      .collection<StaffSecurityEventDoc>(COLLECTIONS.staffSecurityEvents)
      .find(filter)
      .sort({ at: -1 })
      .skip(skip)
      .limit(input.pageSize)
      .toArray(),
    db.collection(COLLECTIONS.staffSecurityEvents).countDocuments(filter),
  ]);
  return {
    items: rows.map((row) => ({
      id: String(row._id),
      eventType: row.eventType,
      actorId: row.actorId ?? null,
      targetUserId: row.targetUserId ?? null,
      outcome: row.outcome,
      previousState: row.previousState ?? null,
      newState: row.newState ?? null,
      metadata: row.metadata ?? null,
      at: row.at.toISOString(),
    })),
    total,
    page: input.page,
    pageSize: input.pageSize,
  };
}