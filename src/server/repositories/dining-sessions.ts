import "server-only";
import type { ClientSession } from "mongodb";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type { TableSessionSource, TableSessionStatus } from "@/lib/dining/operational-types";

export type DiningTableSessionDoc = {
  _id: ObjectId;
  tableId: string;
  reservationId?: string;
  waitlistId?: string;
  guestCount: number;
  guestDisplayName?: string;
  source: TableSessionSource;
  status: TableSessionStatus;
  openedAt: Date;
  openedBy: string;
  closedAt?: Date;
  closedBy?: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

function idOrThrow(id: string) {
  if (!ObjectId.isValid(id)) throw new DomainError("VALIDATION_ERROR", "Invalid session id.", 400);
  return new ObjectId(id);
}

export async function findActiveSessionForTable(tableId: string, session?: ClientSession) {
  const db = await getDb();
  return db.collection<DiningTableSessionDoc>(COLLECTIONS.diningTableSessions).findOne(
    { tableId, status: "ACTIVE" },
    session ? { session } : undefined,
  );
}

export async function listActiveSessions(session?: ClientSession) {
  const db = await getDb();
  return db
    .collection<DiningTableSessionDoc>(COLLECTIONS.diningTableSessions)
    .find({ status: "ACTIVE" }, session ? { session } : undefined)
    .sort({ openedAt: 1 })
    .limit(200)
    .toArray();
}

export async function getSessionById(id: string) {
  const db = await getDb();
  return db.collection<DiningTableSessionDoc>(COLLECTIONS.diningTableSessions).findOne({ _id: idOrThrow(id) });
}

export async function countActiveSessions(session?: ClientSession) {
  const db = await getDb();
  return db.collection(COLLECTIONS.diningTableSessions).countDocuments({ status: "ACTIVE" }, session ? { session } : undefined);
}