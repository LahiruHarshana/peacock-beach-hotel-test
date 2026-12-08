import "server-only";
import { randomBytes } from "node:crypto";
import { ObjectId, type ClientSession, type Filter } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { escapeRegexLiteral } from "@/lib/admin/list-params";
import { DEFAULT_CRM_META, type EnquiryCrmMeta, type EnquiryPriority, type EnquiryStatus } from "@/lib/enquiries/types";
import { normalizeCrmMeta, type RawEnquiryDoc } from "@/lib/enquiries/normalize";
import { canTransitionStatus, isClosedStatus, statusRequiresClosureReason } from "@/lib/enquiries/transitions";
import { DomainError } from "@/lib/errors/api";
import type { Locale } from "@/lib/validation/schemas";

export type RoomEnquiryDoc = Omit<RawEnquiryDoc, "_id"> & {
  _id: ObjectId;
  priceDisplay?: number | null;
  currency?: string | null;
  crm?: EnquiryCrmMeta;
};

export type EnquiryListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: EnquiryStatus | "ALL";
  priority?: EnquiryPriority | "ALL";
  channel?: "whatsapp" | "telegram" | "ALL";
  roomSlug?: string;
  assignedStaffId?: string;
  assigned?: "ALL" | "ASSIGNED" | "UNASSIGNED" | "ME";
  actorId?: string;
  followUp?: "ALL" | "DUE" | "OVERDUE";
  from?: string;
  to?: string;
  sort?: "createdAt" | "updatedAt" | "nextFollowUpAt";
  dir?: "asc" | "desc";
  searchPii?: boolean;
};

function newEnquiryCode() {
  return `RQ${randomBytes(4).toString("hex").toUpperCase()}`;
}

function crmFilterForStatus(status: EnquiryStatus | "ALL") {
  if (status === "ALL") return undefined;
  if (status === "UNCLASSIFIED") {
    return { $or: [{ "crm.status": "UNCLASSIFIED" }, { crm: { $exists: false } }, { "crm.status": { $exists: false } }] };
  }
  return { "crm.status": status };
}

export async function createRoomEnquiry(input: {
  guestName: string;
  phone: string;
  locale: Locale;
  checkIn: string;
  checkOut: string;
  guests: number;
  channel: "whatsapp" | "telegram";
  roomSlug?: string;
  roomTitle?: string;
  priceDisplay?: number | null;
  currency?: string | null;
}) {
  const now = new Date();
  const doc: RoomEnquiryDoc = {
    _id: new ObjectId(),
    code: newEnquiryCode(),
    guestName: input.guestName.trim(),
    phone: input.phone.trim(),
    locale: input.locale,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    guests: input.guests,
    channel: input.channel,
    roomSlug: input.roomSlug,
    roomTitle: input.roomTitle,
    priceDisplay: input.priceDisplay ?? null,
    currency: input.currency ?? null,
    createdAt: now,
    crm: {
      ...DEFAULT_CRM_META,
      status: "NEW",
      updatedAt: now,
    },
  };
  const db = await getDb();
  await db.collection<RoomEnquiryDoc>(COLLECTIONS.roomEnquiries).insertOne(doc);
  return doc;
}

export async function getRoomEnquiryById(id: string) {
  const db = await getDb();
  const doc = await db.collection<RoomEnquiryDoc>(COLLECTIONS.roomEnquiries).findOne({ _id: new ObjectId(id) });
  return doc;
}

function buildListFilter(query: EnquiryListQuery): Filter<RoomEnquiryDoc> {
  const filter: Filter<RoomEnquiryDoc> = {};
  if (query.status && query.status !== "ALL") Object.assign(filter, crmFilterForStatus(query.status));
  if (query.priority && query.priority !== "ALL") filter["crm.priority"] = query.priority;
  if (query.channel && query.channel !== "ALL") filter.channel = query.channel;
  if (query.roomSlug?.trim()) filter.roomSlug = query.roomSlug.trim();
  if (query.assigned === "UNASSIGNED") filter["crm.assignedStaffId"] = null;
  if (query.assigned === "ASSIGNED") filter["crm.assignedStaffId"] = { $ne: null };
  if (query.assigned === "ME" && query.actorId) filter["crm.assignedStaffId"] = query.actorId;
  if (query.assignedStaffId?.trim()) filter["crm.assignedStaffId"] = query.assignedStaffId.trim();
  const createdRange: { $gte?: Date; $lte?: Date } = {};
  if (query.from?.trim()) createdRange.$gte = new Date(`${query.from.trim()}T00:00:00.000Z`);
  if (query.to?.trim()) createdRange.$lte = new Date(`${query.to.trim()}T23:59:59.999Z`);
  if (createdRange.$gte || createdRange.$lte) filter.createdAt = createdRange;
  const now = new Date();
  if (query.followUp === "DUE") {
    filter["crm.nextFollowUpAt"] = { $lte: now };
    filter["crm.status"] = { $nin: ["LOST", "CANCELLED", "SPAM", "CONVERTED"] };
  }
  if (query.followUp === "OVERDUE") {
    filter["crm.nextFollowUpAt"] = { $lt: now };
    filter["crm.status"] = { $nin: ["LOST", "CANCELLED", "SPAM", "CONVERTED"] };
  }
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    const or: Filter<RoomEnquiryDoc>[] = [
      { code: { $regex: pattern, $options: "i" } },
      { roomTitle: { $regex: pattern, $options: "i" } },
      { roomSlug: { $regex: pattern, $options: "i" } },
    ];
    if (query.searchPii) {
      or.push({ guestName: { $regex: pattern, $options: "i" } });
      or.push({ phone: { $regex: pattern, $options: "i" } });
    }
    filter.$or = or;
  }
  return filter;
}

const SORT_ALLOW: Record<string, string> = {
  createdAt: "createdAt",
  updatedAt: "crm.updatedAt",
  nextFollowUpAt: "crm.nextFollowUpAt",
};

export async function listRoomEnquiriesForAdmin(query: EnquiryListQuery) {
  const db = await getDb();
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.pageSize ?? 20, 50);
  const skip = (page - 1) * limit;
  const filter = buildListFilter(query);
  const sortField = SORT_ALLOW[query.sort ?? "createdAt"] ?? "createdAt";
  const sortDir = query.dir === "asc" ? 1 : -1;
  const items = await db
    .collection<RoomEnquiryDoc>(COLLECTIONS.roomEnquiries)
    .find(filter)
    .sort({ [sortField]: sortDir })
    .skip(skip)
    .limit(limit)
    .toArray();
  const total = await db.collection<RoomEnquiryDoc>(COLLECTIONS.roomEnquiries).countDocuments(filter);
  return { items, total, page, pageSize: limit };
}

export async function enquiryPipelineCounts() {
  const db = await getDb();
  const statuses = ["NEW", "CONTACTED", "IN_DISCUSSION", "AWAITING_CONFIRMATION", "CONVERTED"] as const;
  const counts = await Promise.all(
    statuses.map(async (status) => ({
      status,
      count: await db.collection(COLLECTIONS.roomEnquiries).countDocuments({ "crm.status": status }),
    })),
  );
  const unclassified = await db.collection(COLLECTIONS.roomEnquiries).countDocuments({
    $or: [{ crm: { $exists: false } }, { "crm.status": "UNCLASSIFIED" }],
  });
  return [...counts, { status: "UNCLASSIFIED" as const, count: unclassified }];
}

export async function enquiryCrmSummary() {
  const db = await getDb();
  const now = new Date();
  const [newCount, active, unassigned, converted, dueFollowUps, overdueFollowUps] = await Promise.all([
    db.collection(COLLECTIONS.roomEnquiries).countDocuments({ "crm.status": "NEW" }),
    db.collection(COLLECTIONS.roomEnquiries).countDocuments({
      "crm.status": { $in: ["NEW", "CONTACTED", "IN_DISCUSSION", "AWAITING_CONFIRMATION"] },
    }),
    db.collection(COLLECTIONS.roomEnquiries).countDocuments({
      $or: [{ "crm.assignedStaffId": null }, { "crm.assignedStaffId": { $exists: false } }],
      "crm.status": { $nin: ["LOST", "CANCELLED", "SPAM", "CONVERTED"] },
    }),
    db.collection(COLLECTIONS.roomEnquiries).countDocuments({ "crm.status": "CONVERTED" }),
    db.collection(COLLECTIONS.roomEnquiries).countDocuments({
      "crm.nextFollowUpAt": { $lte: now },
      "crm.status": { $nin: ["LOST", "CANCELLED", "SPAM", "CONVERTED"] },
    }),
    db.collection(COLLECTIONS.roomEnquiries).countDocuments({
      "crm.nextFollowUpAt": { $lt: now },
      "crm.status": { $nin: ["LOST", "CANCELLED", "SPAM", "CONVERTED"] },
    }),
  ]);
  return { newCount, active, unassigned, converted, dueFollowUps, overdueFollowUps };
}

function versionFilter(id: string, expectedVersion: number): Filter<RoomEnquiryDoc> {
  if (expectedVersion === 1) {
    return {
      _id: new ObjectId(id),
      $or: [{ "crm.version": 1 }, { crm: { $exists: false } }, { "crm.version": { $exists: false } }],
    } as Filter<RoomEnquiryDoc>;
  }
  return { _id: new ObjectId(id), "crm.version": expectedVersion };
}

export class EnquiryVersionConflictError extends DomainError {
  constructor() {
    super("CONFLICT", "Enquiry was updated elsewhere. Refresh and try again.", 409);
  }
}

async function updateCrmAtomic(
  id: string,
  expectedVersion: number,
  patch: Partial<EnquiryCrmMeta>,
  options?: { session?: ClientSession },
) {
  const db = await getDb();
  const nextVersion = expectedVersion + 1;
  const result = await db.collection<RoomEnquiryDoc>(COLLECTIONS.roomEnquiries).updateOne(
    versionFilter(id, expectedVersion),
    {
      $set: {
        ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [`crm.${k}`, v])),
        "crm.version": nextVersion,
        "crm.updatedAt": new Date(),
      },
    },
    { session: options?.session },
  );
  if (result.matchedCount === 0) throw new EnquiryVersionConflictError();
  const doc = await db.collection<RoomEnquiryDoc>(COLLECTIONS.roomEnquiries).findOne(
    { _id: new ObjectId(id) },
    { session: options?.session },
  );
  if (!doc) throw new DomainError("NOT_FOUND", "Enquiry not found.", 404);
  return doc;
}

export async function patchEnquiryCrm(
  id: string,
  expectedVersion: number,
  patch: { priority?: EnquiryPriority; externalBookingReference?: string | null },
  options?: { session?: ClientSession },
) {
  return updateCrmAtomic(id, expectedVersion, patch, options);
}

export async function setEnquiryStatus(
  id: string,
  expectedVersion: number,
  status: EnquiryStatus,
  closureReason?: string | null,
  externalBookingReference?: string | null,
  options?: { session?: ClientSession },
) {
  const current = await getRoomEnquiryById(id);
  if (!current) throw new DomainError("NOT_FOUND", "Enquiry not found.", 404);
  const crm = normalizeCrmMeta(current.crm);
  if (!canTransitionStatus(crm.status, status)) {
    throw new DomainError("VALIDATION_ERROR", "That status change is not allowed.", 422);
  }
  if (statusRequiresClosureReason(status) && !closureReason?.trim()) {
    throw new DomainError("VALIDATION_ERROR", "Closure reason is required.", 422);
  }
  const now = new Date();
  const patch: Partial<EnquiryCrmMeta> = { status };
  if (closureReason !== undefined) patch.closureReason = closureReason;
  if (externalBookingReference !== undefined) patch.externalBookingReference = externalBookingReference;
  if (isClosedStatus(status)) patch.closedAt = now;
  if (status === "CONVERTED") patch.convertedAt = now;
  if (!isClosedStatus(status)) {
    patch.closedAt = null;
    patch.closureReason = status === crm.status ? crm.closureReason : null;
  }
  return updateCrmAtomic(id, expectedVersion, patch, options);
}

export async function setEnquiryAssignment(
  id: string,
  expectedVersion: number,
  assignedStaffId: string | null,
  options?: { session?: ClientSession },
) {
  const patch: Partial<EnquiryCrmMeta> = {
    assignedStaffId,
    assignedAt: assignedStaffId ? new Date() : null,
  };
  return updateCrmAtomic(id, expectedVersion, patch, options);
}

export async function logEnquiryContact(id: string, expectedVersion: number, options?: { session?: ClientSession }) {
  return updateCrmAtomic(id, expectedVersion, { lastContactedAt: new Date() }, options);
}