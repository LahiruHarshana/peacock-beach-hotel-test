import type { EnquiryCrmMeta } from "@/lib/enquiries/types";
import { DEFAULT_CRM_META, LEGACY_CRM_META } from "@/lib/enquiries/types";

export type RawEnquiryDoc = {
  _id: unknown;
  code: string;
  guestName: string;
  email?: string;
  phone?: string;
  locale: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  roomSlug?: string;
  roomTitle?: string;
  priceDisplay?: number | null;
  currency?: string | null;
  channel: string;
  createdAt: Date;
  crm?: Partial<EnquiryCrmMeta> & { status?: string; priority?: string; version?: number };
};

function toDate(value: unknown): Date | null {
  if (value == null) return null;
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

export function normalizeCrmMeta(raw?: RawEnquiryDoc["crm"]): EnquiryCrmMeta {
  if (!raw || typeof raw !== "object" || !("status" in raw)) {
    return { ...LEGACY_CRM_META, updatedAt: new Date() };
  }
  const updatedAt = toDate(raw.updatedAt) ?? new Date();
  return {
    status: (raw.status as EnquiryCrmMeta["status"]) ?? LEGACY_CRM_META.status,
    priority: (raw.priority as EnquiryCrmMeta["priority"]) ?? DEFAULT_CRM_META.priority,
    assignedStaffId: raw.assignedStaffId ?? null,
    assignedAt: toDate(raw.assignedAt),
    lastContactedAt: toDate(raw.lastContactedAt),
    nextFollowUpAt: toDate(raw.nextFollowUpAt),
    closedAt: toDate(raw.closedAt),
    closureReason: raw.closureReason ?? null,
    convertedAt: toDate(raw.convertedAt),
    externalBookingReference: raw.externalBookingReference ?? null,
    version: typeof raw.version === "number" && raw.version >= 1 ? raw.version : 1,
    updatedAt,
  };
}