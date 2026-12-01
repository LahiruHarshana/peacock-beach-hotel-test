export const ENQUIRY_STATUSES = [
  "UNCLASSIFIED",
  "NEW",
  "CONTACTED",
  "IN_DISCUSSION",
  "AWAITING_CONFIRMATION",
  "CONVERTED",
  "LOST",
  "CANCELLED",
  "SPAM",
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ENQUIRY_PRIORITIES = ["LOW", "NORMAL", "HIGH", "URGENT"] as const;

export type EnquiryPriority = (typeof ENQUIRY_PRIORITIES)[number];

export const FOLLOW_UP_STATUSES = ["PENDING", "COMPLETED", "CANCELLED"] as const;

export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];

export type EnquiryCrmMeta = {
  status: EnquiryStatus;
  priority: EnquiryPriority;
  assignedStaffId: string | null;
  assignedAt: Date | null;
  lastContactedAt: Date | null;
  nextFollowUpAt: Date | null;
  closedAt: Date | null;
  closureReason: string | null;
  convertedAt: Date | null;
  externalBookingReference: string | null;
  version: number;
  updatedAt: Date;
};

export const DEFAULT_CRM_META: EnquiryCrmMeta = {
  status: "NEW",
  priority: "NORMAL",
  assignedStaffId: null,
  assignedAt: null,
  lastContactedAt: null,
  nextFollowUpAt: null,
  closedAt: null,
  closureReason: null,
  convertedAt: null,
  externalBookingReference: null,
  version: 1,
  updatedAt: new Date(0),
};

export const LEGACY_CRM_META: EnquiryCrmMeta = {
  ...DEFAULT_CRM_META,
  status: "UNCLASSIFIED",
  version: 1,
};