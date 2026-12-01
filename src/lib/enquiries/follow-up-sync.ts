import "server-only";
import { ObjectId, type ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { normalizeCrmMeta } from "@/lib/enquiries/normalize";
import { resolveNextFollowUpAt } from "@/lib/enquiries/follow-up-policy";

/**
 * Policy: `crm.nextFollowUpAt` is the earliest due date among PENDING follow-ups
 * when the enquiry is in an open CRM status. Closed enquiries (CONVERTED, LOST, CANCELLED, SPAM)
 * store `null` so dashboard counters exclude them, but follow-up rows remain for audit/completion.
 */
export async function recomputeEnquiryNextFollowUpAt(enquiryId: string, session?: ClientSession): Promise<Date | null> {
  const db = await getDb();
  const enquiry = await db.collection(COLLECTIONS.roomEnquiries).findOne(
    { _id: new ObjectId(enquiryId) },
    { session, projection: { crm: 1 } },
  );
  if (!enquiry) return null;
  const crm = normalizeCrmMeta(enquiry.crm as never);
  const pending = await db
    .collection(COLLECTIONS.enquiryFollowUps)
    .find({ enquiryId, status: "PENDING" }, { session })
    .sort({ dueAt: 1 })
    .limit(1)
    .toArray();
  const dates = pending.map((row) => row.dueAt as Date);
  const nextAt = resolveNextFollowUpAt(crm.status, dates);
  await db.collection(COLLECTIONS.roomEnquiries).updateOne(
    { _id: new ObjectId(enquiryId) },
    { $set: { "crm.nextFollowUpAt": nextAt, "crm.updatedAt": new Date() } },
    { session },
  );
  return nextAt;
}