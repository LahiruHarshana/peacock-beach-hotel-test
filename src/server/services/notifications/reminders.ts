import "server-only";
import { COLLECTIONS } from "@/lib/db/collections";
import { getDb } from "@/lib/db/client";
import { buildReminderDeduplicationKey } from "@/lib/notifications/deduplication";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { processNotificationBatch } from "@/server/services/notifications/process";

function colomboDateKey(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now)
    .replace(/\//g, "-");
}

/** Scans due CRM follow-ups and emits reminder events (idempotent per enquiry/day/window). */
export async function runFollowUpReminderScan(now = new Date()) {
  const db = await getDb();
  const dayKey = colomboDateKey(now);
  const due = await db
    .collection(COLLECTIONS.enquiryFollowUps)
    .find({ status: "PENDING", dueAt: { $lte: now } })
    .limit(200)
    .toArray();
  let emitted = 0;
  for (const row of due) {
    const enquiry = await db.collection(COLLECTIONS.roomEnquiries).findOne({ _id: row.enquiryId });
    if (!enquiry?.crm || ["CONVERTED", "LOST", "CANCELLED"].includes(String(enquiry.crm.status))) continue;
    const overdue = row.dueAt < new Date(now.getTime() - 15 * 60_000);
    const eventType = overdue ? "crm.follow_up.overdue" : "crm.follow_up.due";
    const window = overdue ? `${dayKey}:overdue` : `${dayKey}:due`;
    const deduplicationKey = buildReminderDeduplicationKey(eventType, String(row.enquiryId), window);
    const created = await emitNotificationEvent({
      eventType,
      entityType: "room_enquiry",
      entityId: String(row.enquiryId),
      actorId: null,
      payload: { code: enquiry.code, followUpId: String(row._id) },
      deduplicationKey,
    });
    if (created) emitted++;
  }
  return { emitted, scanned: due.length };
}

export async function runReminderCycle() {
  const reminders = await runFollowUpReminderScan();
  const processed = await processNotificationBatch(`reminder-${Date.now()}`);
  return { reminders, processed };
}