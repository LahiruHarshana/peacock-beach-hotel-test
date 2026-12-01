import { z } from "zod";
import { ENQUIRY_PRIORITIES, ENQUIRY_STATUSES, FOLLOW_UP_STATUSES } from "@/lib/enquiries/types";

const objectId = z.string().regex(/^[a-f0-9]{24}$/i);

export const enquiryListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(20),
    q: z.string().max(120).optional(),
    status: z.enum([...ENQUIRY_STATUSES, "ALL"] as [string, ...string[]]).optional(),
    priority: z.enum([...ENQUIRY_PRIORITIES, "ALL"] as [string, ...string[]]).optional(),
    channel: z.enum(["whatsapp", "telegram", "ALL"]).optional(),
    roomSlug: z.string().max(80).optional(),
    assignedStaffId: z.string().max(80).optional(),
    assigned: z.enum(["ALL", "ASSIGNED", "UNASSIGNED", "ME"]).optional(),
    followUp: z.enum(["ALL", "DUE", "OVERDUE"]).optional(),
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    sort: z.enum(["createdAt", "updatedAt", "nextFollowUpAt"]).default("createdAt"),
    dir: z.enum(["asc", "desc"]).default("desc"),
  })
  .strict();

export const enquiryPatchSchema = z
  .object({
    version: z.number().int().min(1),
    priority: z.enum(ENQUIRY_PRIORITIES).optional(),
    externalBookingReference: z.string().trim().max(80).nullable().optional(),
  })
  .strict();

export const enquiryStatusSchema = z
  .object({
    version: z.number().int().min(1),
    status: z.enum(ENQUIRY_STATUSES),
    closureReason: z.string().trim().max(500).nullable().optional(),
    externalBookingReference: z.string().trim().max(80).nullable().optional(),
  })
  .strict();

export const enquiryAssignmentSchema = z
  .object({
    version: z.number().int().min(1),
    assignedStaffId: z.string().max(80).nullable(),
  })
  .strict();

export const enquiryNoteSchema = z
  .object({
    content: z.string().trim().min(1).max(4000),
  })
  .strict();

export const enquiryFollowUpSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000).optional(),
    dueAt: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/)),
    assignedStaffId: objectId.optional(),
  })
  .strict();

export const enquiryFollowUpPatchSchema = z
  .object({
    version: z.number().int().min(1),
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    dueAt: z.string().datetime({ offset: true }).optional(),
    status: z.enum(FOLLOW_UP_STATUSES).optional(),
    assignedStaffId: objectId.optional(),
  })
  .strict();

export const logCommunicationSchema = z
  .object({
    version: z.number().int().min(1),
    channel: z.enum(["whatsapp", "telegram", "email", "phone", "other"]),
    summary: z.string().trim().min(1).max(500),
  })
  .strict();