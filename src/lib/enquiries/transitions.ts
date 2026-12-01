import type { EnquiryStatus } from "@/lib/enquiries/types";

const CLOSED: EnquiryStatus[] = ["CONVERTED", "LOST", "CANCELLED", "SPAM"];

const ALLOWED: Record<EnquiryStatus, EnquiryStatus[]> = {
  UNCLASSIFIED: ["NEW", "SPAM", "CONTACTED", "LOST", "CANCELLED"],
  NEW: ["CONTACTED", "IN_DISCUSSION", "SPAM", "LOST", "CANCELLED"],
  CONTACTED: ["IN_DISCUSSION", "AWAITING_CONFIRMATION", "LOST", "CANCELLED", "SPAM", "NEW"],
  IN_DISCUSSION: ["AWAITING_CONFIRMATION", "CONTACTED", "CONVERTED", "LOST", "CANCELLED"],
  AWAITING_CONFIRMATION: ["CONVERTED", "IN_DISCUSSION", "LOST", "CANCELLED"],
  CONVERTED: ["IN_DISCUSSION", "NEW"],
  LOST: ["NEW", "IN_DISCUSSION"],
  CANCELLED: ["NEW"],
  SPAM: ["NEW", "UNCLASSIFIED"],
};

export function canTransitionStatus(from: EnquiryStatus, to: EnquiryStatus): boolean {
  if (from === to) return true;
  return (ALLOWED[from] ?? []).includes(to);
}

export function statusRequiresClosureReason(status: EnquiryStatus): boolean {
  return status === "LOST" || status === "CANCELLED" || status === "SPAM";
}

export function isClosedStatus(status: EnquiryStatus): boolean {
  return CLOSED.includes(status);
}