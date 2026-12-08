import "server-only";
import { runInTransaction } from "@/lib/db/transaction";
import { recomputeEnquiryNextFollowUpAt } from "@/lib/enquiries/follow-up-sync";
import { normalizeCrmMeta } from "@/lib/enquiries/normalize";
import type { EnquiryPriority, EnquiryStatus } from "@/lib/enquiries/types";
import { appendEnquiryActivity } from "@/server/repositories/enquiry-activities";
import { createEnquiryFollowUp, patchFollowUp, listEnquiryFollowUpsForEnquiry } from "@/server/repositories/enquiry-follow-ups";
import { createEnquiryNote, listEnquiryNotes } from "@/server/repositories/enquiry-notes";
import {
  getRoomEnquiryById,
  logEnquiryContact,
  patchEnquiryCrm,
  setEnquiryAssignment,
  setEnquiryStatus,
} from "@/server/repositories/room-enquiries";
import { writeAuditLog } from "@/server/audit/write-audit-log";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";

async function afterEnquiryStatusChange(enquiryId: string, session: import("mongodb").ClientSession) {
  await recomputeEnquiryNextFollowUpAt(enquiryId, session);
}

export async function changeEnquiryStatus(input: {
  enquiryId: string;
  actorId: string;
  requestId: string;
  version: number;
  status: EnquiryStatus;
  closureReason?: string | null;
  externalBookingReference?: string | null;
}) {
  const before = await getRoomEnquiryById(input.enquiryId);
  const beforeStatus = before ? normalizeCrmMeta(before.crm).status : undefined;

  return runInTransaction(async ({ session }) => {
    const doc = await setEnquiryStatus(
      input.enquiryId,
      input.version,
      input.status,
      input.closureReason,
      input.externalBookingReference,
      { session },
    );
    await afterEnquiryStatusChange(input.enquiryId, session);
    await appendEnquiryActivity(
      {
        enquiryId: input.enquiryId,
        actorId: input.actorId,
        action: input.status === "CONVERTED" ? "enquiry.converted" : "enquiry.status",
        previousStatus: beforeStatus,
        newStatus: input.status,
      },
      { session },
    );
    await writeAuditLog(
      {
        actorId: input.actorId,
        action: "enquiry.status",
        targetType: "room_enquiry",
        targetId: input.enquiryId,
        requestId: input.requestId,
        summary: `${doc.code} → ${input.status}`,
      },
      { session },
    );
    await emitNotificationEvent(
      {
        eventType:
          input.status === "CONVERTED" ? "crm.enquiry.converted" : "crm.enquiry.status_changed",
        entityType: "room_enquiry",
        entityId: input.enquiryId,
        actorId: input.actorId,
        payload: { code: doc.code, status: input.status },
      },
      { session },
    );
    scheduleNotificationProcessing();
    return doc;
  });
}

export async function changeEnquiryPriority(input: {
  enquiryId: string;
  actorId: string;
  requestId: string;
  version: number;
  priority: EnquiryPriority;
}) {
  const before = await getRoomEnquiryById(input.enquiryId);
  const prev = before ? normalizeCrmMeta(before.crm).priority : undefined;

  return runInTransaction(async ({ session }) => {
    const doc = await patchEnquiryCrm(input.enquiryId, input.version, { priority: input.priority }, { session });
    await appendEnquiryActivity(
      {
        enquiryId: input.enquiryId,
        actorId: input.actorId,
        action: "enquiry.priority",
        metadata: { summary: prev ? `${prev} → ${input.priority}` : input.priority },
      },
      { session },
    );
    await writeAuditLog(
      {
        actorId: input.actorId,
        action: "enquiry.priority",
        targetType: "room_enquiry",
        targetId: input.enquiryId,
        requestId: input.requestId,
        summary: doc.code,
      },
      { session },
    );
    return doc;
  });
}

export async function patchEnquiryMetadata(input: {
  enquiryId: string;
  actorId: string;
  requestId: string;
  version: number;
  priority?: EnquiryPriority;
  externalBookingReference?: string | null;
}) {
  const before = await getRoomEnquiryById(input.enquiryId);
  const prevPriority = before ? normalizeCrmMeta(before.crm).priority : undefined;

  return runInTransaction(async ({ session }) => {
    const patch = {
      ...(input.priority ? { priority: input.priority } : {}),
      ...(input.externalBookingReference !== undefined
        ? { externalBookingReference: input.externalBookingReference }
        : {}),
    };
    const doc = await patchEnquiryCrm(input.enquiryId, input.version, patch, { session });
    if (input.priority && input.priority !== prevPriority) {
      await appendEnquiryActivity(
        {
          enquiryId: input.enquiryId,
          actorId: input.actorId,
          action: "enquiry.priority",
          metadata: { summary: `${prevPriority} → ${input.priority}` },
        },
        { session },
      );
    }
    await writeAuditLog(
      {
        actorId: input.actorId,
        action: "enquiry.update",
        targetType: "room_enquiry",
        targetId: input.enquiryId,
        requestId: input.requestId,
        summary: doc.code,
      },
      { session },
    );
    return doc;
  });
}

export async function assignEnquiry(input: {
  enquiryId: string;
  actorId: string;
  requestId: string;
  version: number;
  assignedStaffId: string | null;
}) {
  return runInTransaction(async ({ session }) => {
    const doc = await setEnquiryAssignment(input.enquiryId, input.version, input.assignedStaffId, { session });
    await appendEnquiryActivity(
      {
        enquiryId: input.enquiryId,
        actorId: input.actorId,
        action: "enquiry.assignment",
        metadata: { assignedStaffId: input.assignedStaffId },
      },
      { session },
    );
    await writeAuditLog(
      {
        actorId: input.actorId,
        action: "enquiry.assign",
        targetType: "room_enquiry",
        targetId: input.enquiryId,
        requestId: input.requestId,
        summary: doc.code,
      },
      { session },
    );
    if (input.assignedStaffId) {
      await emitNotificationEvent(
        {
          eventType: "crm.enquiry.assigned",
          entityType: "room_enquiry",
          entityId: input.enquiryId,
          actorId: input.actorId,
          payload: { code: doc.code, assignedStaffId: input.assignedStaffId },
        },
        { session },
      );
    }
    scheduleNotificationProcessing();
    return doc;
  });
}

export async function addEnquiryNote(input: { enquiryId: string; actorId: string; requestId: string; content: string }) {
  return runInTransaction(async ({ session }) => {
    const note = await createEnquiryNote(input.enquiryId, input.actorId, input.content, { session });
    await appendEnquiryActivity(
      {
        enquiryId: input.enquiryId,
        actorId: input.actorId,
        action: "enquiry.note",
        metadata: { noteId: String(note._id) },
      },
      { session },
    );
    await writeAuditLog(
      {
        actorId: input.actorId,
        action: "enquiry.note",
        targetType: "room_enquiry",
        targetId: input.enquiryId,
        requestId: input.requestId,
        summary: `Note added (${input.content.length} chars)`,
      },
      { session },
    );
    return note;
  });
}

export async function logEnquiryCommunication(input: {
  enquiryId: string;
  actorId: string;
  requestId: string;
  version: number;
  channel: string;
  summary: string;
}) {
  return runInTransaction(async ({ session }) => {
    const doc = await logEnquiryContact(input.enquiryId, input.version, { session });
    await appendEnquiryActivity(
      {
        enquiryId: input.enquiryId,
        actorId: input.actorId,
        action: "enquiry.communication",
        metadata: { channel: input.channel, summary: input.summary.slice(0, 200) },
      },
      { session },
    );
    await writeAuditLog(
      {
        actorId: input.actorId,
        action: "enquiry.communication",
        targetType: "room_enquiry",
        targetId: input.enquiryId,
        requestId: input.requestId,
        summary: `${input.channel}: ${input.summary.slice(0, 120)}`,
      },
      { session },
    );
    return doc;
  });
}

export async function createFollowUpForEnquiry(input: {
  enquiryId: string;
  actorId: string;
  requestId: string;
  assignedStaffId: string;
  title: string;
  description: string;
  dueAt: Date;
}) {
  return runInTransaction(async ({ session }) => {
    const followUp = await createEnquiryFollowUp(
      {
        enquiryId: input.enquiryId,
        assignedStaffId: input.assignedStaffId,
        createdBy: input.actorId,
        title: input.title,
        description: input.description,
        dueAt: input.dueAt,
      },
      { session },
    );
    await recomputeEnquiryNextFollowUpAt(input.enquiryId, session);
    await appendEnquiryActivity(
      {
        enquiryId: input.enquiryId,
        actorId: input.actorId,
        action: "enquiry.follow_up",
        metadata: { followUpId: String(followUp._id) },
      },
      { session },
    );
    await writeAuditLog(
      {
        actorId: input.actorId,
        action: "enquiry.follow_up.create",
        targetType: "room_enquiry",
        targetId: input.enquiryId,
        requestId: input.requestId,
        summary: input.title,
      },
      { session },
    );
    const enquiry = await getRoomEnquiryById(input.enquiryId);
    await emitNotificationEvent(
      {
        eventType: "crm.follow_up.assigned",
        entityType: "room_enquiry",
        entityId: input.enquiryId,
        actorId: input.actorId,
        payload: { code: enquiry?.code, assignedStaffId: input.assignedStaffId },
      },
      { session },
    );
    return followUp;
  }).then((followUp) => {
    scheduleNotificationProcessing();
    return followUp;
  });
}

export async function updateEnquiryFollowUp(input: {
  followUpId: string;
  enquiryId: string;
  actorId: string;
  requestId: string;
  version: number;
  patch: Parameters<typeof patchFollowUp>[2];
}) {
  return runInTransaction(async ({ session }) => {
    const saved = await patchFollowUp(input.followUpId, input.version, input.patch, input.actorId, { session });
    if (!saved) throw new Error("Follow-up missing after update.");
    await recomputeEnquiryNextFollowUpAt(input.enquiryId, session);
    await appendEnquiryActivity(
      {
        enquiryId: input.enquiryId,
        actorId: input.actorId,
        action: "enquiry.follow_up",
        metadata: { followUpId: input.followUpId, summary: saved.status },
      },
      { session },
    );
    await writeAuditLog(
      {
        actorId: input.actorId,
        action: "enquiry.follow_up.update",
        targetType: "enquiry_follow_up",
        targetId: input.followUpId,
        requestId: input.requestId,
        summary: saved.title,
      },
      { session },
    );
    return saved;
  });
}

export { listEnquiryNotes, listEnquiryFollowUpsForEnquiry };