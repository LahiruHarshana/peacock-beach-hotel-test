import "server-only";
import type { EnquiryFollowUpDoc } from "@/server/repositories/enquiry-follow-ups";

export function mapFollowUpListItem(f: EnquiryFollowUpDoc) {
  const overdue = f.status === "PENDING" && f.dueAt.getTime() < Date.now();
  return {
    id: String(f._id),
    enquiryId: f.enquiryId,
    title: f.title,
    description: f.description,
    dueAt: f.dueAt.toISOString(),
    status: f.status,
    assignedStaffId: f.assignedStaffId,
    version: f.version,
    overdue,
  };
}