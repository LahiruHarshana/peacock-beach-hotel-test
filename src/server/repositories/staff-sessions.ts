import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import type { StaffSessionDoc, StaffSessionStatus } from "@/lib/staff/types";

const SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

export async function createStaffSession(input: {
  userId: string;
  tokenVersion: number;
  userAgent?: string;
  ipHint?: string;
  session?: ClientSession;
}): Promise<{ sessionId: string; expiresAt: Date }> {
  const db = await getDb();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_MS);
  const doc: StaffSessionDoc = {
    _id: new ObjectId(),
    userId: input.userId,
    status: "ACTIVE",
    tokenVersion: input.tokenVersion,
    userAgent: input.userAgent?.slice(0, 512),
    ipHint: input.ipHint?.slice(0, 64),
    createdAt: now,
    lastActivityAt: now,
    expiresAt,
  };
  await db.collection(COLLECTIONS.staffSessions).insertOne(doc, input.session ? { session: input.session } : undefined);
  return { sessionId: String(doc._id), expiresAt };
}

export async function touchStaffSession(sessionId: string) {
  if (!ObjectId.isValid(sessionId)) return false;
  const db = await getDb();
  const res = await db.collection(COLLECTIONS.staffSessions).updateOne(
    { _id: new ObjectId(sessionId), status: "ACTIVE", expiresAt: { $gt: new Date() } },
    { $set: { lastActivityAt: new Date() } },
  );
  return res.modifiedCount === 1;
}

export async function getStaffSession(sessionId: string): Promise<StaffSessionDoc | null> {
  if (!ObjectId.isValid(sessionId)) return null;
  const db = await getDb();
  return db.collection<StaffSessionDoc>(COLLECTIONS.staffSessions).findOne({ _id: new ObjectId(sessionId) });
}

export function staffSessionIsValid(
  doc: StaffSessionDoc | null,
  userId: string,
  tokenVersion: number,
): doc is StaffSessionDoc {
  if (!doc) return false;
  if (doc.userId !== userId) return false;
  if (doc.status !== "ACTIVE") return false;
  if (doc.tokenVersion !== tokenVersion) return false;
  if (doc.expiresAt.getTime() <= Date.now()) return false;
  return true;
}

export async function listStaffSessions(input: {
  page: number;
  pageSize: number;
  userId?: string;
  status?: StaffSessionStatus;
}) {
  const db = await getDb();
  const filter: Record<string, unknown> = {};
  if (input.userId) filter.userId = input.userId;
  if (input.status) filter.status = input.status;
  const skip = (input.page - 1) * input.pageSize;
  const [rows, total] = await Promise.all([
    db
      .collection<StaffSessionDoc>(COLLECTIONS.staffSessions)
      .find(filter)
      .sort({ lastActivityAt: -1 })
      .skip(skip)
      .limit(input.pageSize)
      .toArray(),
    db.collection(COLLECTIONS.staffSessions).countDocuments(filter),
  ]);
  return { items: rows, total, page: input.page, pageSize: input.pageSize };
}

export async function revokeStaffSession(sessionId: string, actorId: string, txSession?: ClientSession) {
  if (!ObjectId.isValid(sessionId)) return false;
  const db = await getDb();
  const now = new Date();
  const res = await db.collection(COLLECTIONS.staffSessions).updateOne(
    { _id: new ObjectId(sessionId), status: "ACTIVE" },
    { $set: { status: "REVOKED", revokedAt: now, revokedBy: actorId } },
    txSession ? { session: txSession } : undefined,
  );
  return res.modifiedCount === 1;
}

export async function revokeAllStaffSessions(
  userId: string,
  actorId: string,
  exceptSessionId?: string,
  txSession?: ClientSession,
) {
  const db = await getDb();
  const filter: Record<string, unknown> = { userId, status: "ACTIVE" };
  if (exceptSessionId && ObjectId.isValid(exceptSessionId)) {
    filter._id = { $ne: new ObjectId(exceptSessionId) };
  }
  const now = new Date();
  const res = await db.collection(COLLECTIONS.staffSessions).updateMany(
    filter,
    { $set: { status: "REVOKED", revokedAt: now, revokedBy: actorId } },
    txSession ? { session: txSession } : undefined,
  );
  return res.modifiedCount;
}