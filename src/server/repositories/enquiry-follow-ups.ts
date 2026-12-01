import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { escapeRegexLiteral } from "@/lib/admin/list-params";
import { DomainError } from "@/lib/errors/api";
import type { FollowUpStatus } from "@/lib/enquiries/types";

export type EnquiryFollowUpDoc = {
  _id: ObjectId;
  enquiryId: string;
  assignedStaffId: string;
  createdBy: string;
  title: string;
  description: string;
  dueAt: Date;
  status: FollowUpStatus;
  completedAt: Date | null;
  completedBy: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type FollowUpListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: FollowUpStatus | "ALL";
  assignedStaffId?: string;
  assigned?: "ME" | "ALL";
  actorId?: string;
  from?: string;
  to?: string;
  bucket?: "TODAY" | "UPCOMING" | "OVERDUE" | "COMPLETED" | "ALL";
};

export async function createEnquiryFollowUp(
  input: {
    enquiryId: string;
    assignedStaffId: string;
    createdBy: string;
    title: string;
    description: string;
    dueAt: Date;
  },
  options?: { session?: ClientSession },
) {
  const now = new Date();
  const doc: EnquiryFollowUpDoc = {
    _id: new ObjectId(),
    enquiryId: input.enquiryId,
    assignedStaffId: input.assignedStaffId,
    createdBy: input.createdBy,
    title: input.title,
    description: input.description,
    dueAt: input.dueAt,
    status: "PENDING",
    completedAt: null,
    completedBy: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
  const db = await getDb();
  await db.collection(COLLECTIONS.enquiryFollowUps).insertOne(doc, { session: options?.session });
  return doc;
}

export async function listEnquiryFollowUpsForEnquiry(enquiryId: string) {
  const db = await getDb();
  return db
    .collection<EnquiryFollowUpDoc>(COLLECTIONS.enquiryFollowUps)
    .find({ enquiryId })
    .sort({ dueAt: 1 })
    .toArray();
}

export async function listFollowUpsAdmin(query: FollowUpListQuery) {
  const db = await getDb();
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.pageSize ?? 30, 50);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = {};
  if (query.status && query.status !== "ALL") filter.status = query.status;
  if (query.assigned === "ME" && query.actorId) filter.assignedStaffId = query.actorId;
  if (query.assignedStaffId) filter.assignedStaffId = query.assignedStaffId;
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setUTCHours(0, 0, 0, 0);
  const todayEnd = new Date(now);
  todayEnd.setUTCHours(23, 59, 59, 999);
  if (query.bucket === "TODAY") {
    filter.status = "PENDING";
    filter.dueAt = { $gte: todayStart, $lte: todayEnd };
  }
  if (query.bucket === "UPCOMING") {
    filter.status = "PENDING";
    filter.dueAt = { $gt: todayEnd };
  }
  if (query.bucket === "OVERDUE") {
    filter.status = "PENDING";
    filter.dueAt = { $lt: now };
  }
  if (query.bucket === "COMPLETED") filter.status = "COMPLETED";
  const dueRange: { $gte?: Date; $lte?: Date } = {};
  if (query.from?.trim()) dueRange.$gte = new Date(`${query.from.trim()}T00:00:00.000Z`);
  if (query.to?.trim()) dueRange.$lte = new Date(`${query.to.trim()}T23:59:59.999Z`);
  if (dueRange.$gte || dueRange.$lte) filter.dueAt = dueRange;
  if (query.q?.trim()) {
    const pattern = escapeRegexLiteral(query.q.trim());
    filter.$or = [{ title: { $regex: pattern, $options: "i" } }, { description: { $regex: pattern, $options: "i" } }];
  }
  const items = await db
    .collection<EnquiryFollowUpDoc>(COLLECTIONS.enquiryFollowUps)
    .find(filter)
    .sort({ dueAt: 1 })
    .skip(skip)
    .limit(limit)
    .toArray();
  const total = await db.collection(COLLECTIONS.enquiryFollowUps).countDocuments(filter);
  return { items, total, page, pageSize: limit };
}

export class FollowUpVersionConflictError extends DomainError {
  constructor() {
    super("CONFLICT", "Follow-up was updated elsewhere.", 409);
  }
}

export async function patchFollowUp(
  id: string,
  expectedVersion: number,
  patch: Partial<Pick<EnquiryFollowUpDoc, "title" | "description" | "dueAt" | "status" | "assignedStaffId">>,
  actorId?: string,
  options?: { session?: ClientSession },
) {
  const db = await getDb();
  const filter =
    expectedVersion === 1
      ? { _id: new ObjectId(id), $or: [{ version: 1 }, { version: { $exists: false } }] }
      : { _id: new ObjectId(id), version: expectedVersion };
  const set: Record<string, unknown> = { updatedAt: new Date(), version: expectedVersion + 1 };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined) set[key] = value;
  }
  if (patch.status === "COMPLETED") {
    set.completedAt = new Date();
    if (actorId) set.completedBy = actorId;
  }
  const result = await db.collection(COLLECTIONS.enquiryFollowUps).updateOne(filter, { $set: set }, { session: options?.session });
  if (result.matchedCount === 0) throw new FollowUpVersionConflictError();
  return db.collection<EnquiryFollowUpDoc>(COLLECTIONS.enquiryFollowUps).findOne(
    { _id: new ObjectId(id) },
    { session: options?.session },
  );
}