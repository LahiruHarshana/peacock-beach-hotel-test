import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

export const ENQUIRY_ACTIVITY_ACTIONS = [
  "enquiry.received",
  "enquiry.status",
  "enquiry.priority",
  "enquiry.assignment",
  "enquiry.note",
  "enquiry.follow_up",
  "enquiry.communication",
  "enquiry.converted",
] as const;

export type EnquiryActivityAction = (typeof ENQUIRY_ACTIVITY_ACTIONS)[number];

export type EnquiryActivityDoc = {
  _id: ObjectId;
  enquiryId: string;
  actorId: string;
  action: EnquiryActivityAction;
  previousStatus?: string;
  newStatus?: string;
  metadata?: Record<string, string | number | boolean | null>;
  createdAt: Date;
};

export async function listEnquiryActivities(enquiryId: string, limit = 100) {
  const db = await getDb();
  return db
    .collection<EnquiryActivityDoc>(COLLECTIONS.enquiryActivities)
    .find({ enquiryId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
}

export async function appendEnquiryActivity(
  input: {
    enquiryId: string;
    actorId: string;
    action: EnquiryActivityAction;
    previousStatus?: string;
    newStatus?: string;
    metadata?: Record<string, string | number | boolean | null>;
  },
  options?: { session?: ClientSession },
) {
  const db = await getDb();
  const safeMeta: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(input.metadata ?? {})) {
    if (["channel", "summary", "followUpId", "noteId", "assignedStaffId"].includes(key)) {
      safeMeta[key] = value;
    }
  }
  const doc: EnquiryActivityDoc = {
    _id: new ObjectId(),
    enquiryId: input.enquiryId,
    actorId: input.actorId,
    action: input.action,
    previousStatus: input.previousStatus,
    newStatus: input.newStatus,
    metadata: Object.keys(safeMeta).length ? safeMeta : undefined,
    createdAt: new Date(),
  };
  await db.collection(COLLECTIONS.enquiryActivities).insertOne(doc, { session: options?.session });
  return doc;
}