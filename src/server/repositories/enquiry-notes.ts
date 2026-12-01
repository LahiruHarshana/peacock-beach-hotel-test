import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

export type EnquiryNoteDoc = {
  _id: ObjectId;
  enquiryId: string;
  authorId: string;
  content: string;
  createdAt: Date;
};

export async function listEnquiryNotes(enquiryId: string, limit = 50) {
  const db = await getDb();
  return db
    .collection<EnquiryNoteDoc>(COLLECTIONS.enquiryNotes)
    .find({ enquiryId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
}

export async function createEnquiryNote(
  enquiryId: string,
  authorId: string,
  content: string,
  options?: { session?: ClientSession },
) {
  const db = await getDb();
  const doc: EnquiryNoteDoc = {
    _id: new ObjectId(),
    enquiryId,
    authorId,
    content,
    createdAt: new Date(),
  };
  await db.collection(COLLECTIONS.enquiryNotes).insertOne(doc, { session: options?.session });
  return doc;
}