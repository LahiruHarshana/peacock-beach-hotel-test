import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { escapeRegexLiteral } from "@/lib/admin/list-params";
import { DomainError } from "@/lib/errors/api";

export type EventDoc = {
  _id: ObjectId;
  slug: string;
  title: { en: string; ru: string };
  description: { en: string; ru: string };
  startAt: Date;
  endAt: Date;
  heroMedia?: { publicId: string; resourceType: "image" | "video" } | null;
  status: "DRAFT" | "PUBLISHED";
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

const publicProjection = {
  slug: 1,
  title: 1,
  description: 1,
  startAt: 1,
  endAt: 1,
  heroMedia: 1,
} as const;

export async function listPublishedEvents(limit = 50) {
  const db = await getDb();
  return db
    .collection<EventDoc>(COLLECTIONS.events)
    .find({ status: "PUBLISHED" })
    .project(publicProjection)
    .sort({ startAt: 1 })
    .limit(Math.min(limit, 50))
    .toArray();
}

export async function getPublishedEventBySlug(slug: string) {
  const db = await getDb();
  return db
    .collection<EventDoc>(COLLECTIONS.events)
    .findOne({ slug, status: "PUBLISHED" }, { projection: publicProjection });
}

export type EventListQuery = {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: "DRAFT" | "PUBLISHED" | "ALL";
  when?: "upcoming" | "past" | "all";
};

export async function listEventsForAdmin(page = 1, pageSize = 20) {
  return listEventsForAdminQuery({ page, pageSize });
}

export type EventRangeQuery = {
  from: Date;
  to: Date;
  status?: "DRAFT" | "PUBLISHED" | "ALL";
};

export async function listEventsInRange(query: EventRangeQuery) {
  const db = await getDb();
  const filter: Record<string, unknown> = {
    startAt: { $lte: query.to },
    endAt: { $gte: query.from },
  };
  if (query.status && query.status !== "ALL") filter.status = query.status;
  return db
    .collection<EventDoc>(COLLECTIONS.events)
    .find(filter)
    .sort({ startAt: 1 })
    .limit(200)
    .project({
      slug: 1,
      title: 1,
      startAt: 1,
      endAt: 1,
      status: 1,
    })
    .toArray();
}

export async function listEventsForAdminQuery(query: EventListQuery) {
  const db = await getDb();
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.pageSize ?? 20, 50);
  const skip = (page - 1) * limit;
  const filter: Record<string, unknown> = {};
  if (query.status && query.status !== "ALL") filter.status = query.status;
  const q = query.q?.trim();
  if (q) {
    const pattern = escapeRegexLiteral(q);
    filter.$or = [
      { slug: { $regex: pattern, $options: "i" } },
      { "title.en": { $regex: pattern, $options: "i" } },
      { "title.ru": { $regex: pattern, $options: "i" } },
    ];
  }
  const now = new Date();
  if (query.when === "upcoming") filter.endAt = { $gte: now };
  if (query.when === "past") filter.endAt = { $lt: now };
  const items = await db
    .collection<EventDoc>(COLLECTIONS.events)
    .find(filter)
    .sort({ startAt: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();
  const total = await db.collection(COLLECTIONS.events).countDocuments(filter);
  return { items, total, page, pageSize: limit };
}

export async function getEventById(id: string) {
  if (!ObjectId.isValid(id)) {
    throw new DomainError("VALIDATION_ERROR", "Invalid event id.", 400);
  }
  const db = await getDb();
  return db.collection<EventDoc>(COLLECTIONS.events).findOne({ _id: new ObjectId(id) });
}

export async function createEvent(
  input: Omit<EventDoc, "_id" | "version" | "createdAt" | "updatedAt">,
) {
  const db = await getDb();
  const now = new Date();
  const doc = { ...input, version: 1, createdAt: now, updatedAt: now };
  const result = await db.collection(COLLECTIONS.events).insertOne(doc);
  return { ...doc, _id: result.insertedId };
}

export async function updateEventIfVersionMatches(
  id: string,
  version: number,
  update: Partial<EventDoc>,
  session?: ClientSession,
) {
  if (!ObjectId.isValid(id)) {
    throw new DomainError("VALIDATION_ERROR", "Invalid event id.", 400);
  }
  const db = await getDb();
  const opts = session ? { session } : undefined;
  const result = await db.collection<EventDoc>(COLLECTIONS.events).updateOne(
    { _id: new ObjectId(id), version },
    { $set: { ...update, updatedAt: new Date() }, $inc: { version: 1 } },
    opts,
  );
  if (result.matchedCount === 0) {
    throw new DomainError("CONFLICT", "Event was updated elsewhere. Refresh and try again.", 409);
  }
}

export async function deleteEventIfVersionMatches(id: string, version: number) {
  if (!ObjectId.isValid(id)) {
    throw new DomainError("VALIDATION_ERROR", "Invalid event id.", 400);
  }
  const db = await getDb();
  const result = await db.collection(COLLECTIONS.events).deleteOne({ _id: new ObjectId(id), version });
  if (result.deletedCount === 0) {
    throw new DomainError("CONFLICT", "Event was updated elsewhere. Refresh and try again.", 409);
  }
}

export function eventHasRequiredPublishFields(event: EventDoc): boolean {
  return (
    event.title.en.trim().length > 0 &&
    event.title.ru.trim().length > 0 &&
    event.description.en.trim().length > 0 &&
    event.description.ru.trim().length > 0
  );
}
