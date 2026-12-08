import { normalizeCrmMeta, type RawEnquiryDoc } from "@/lib/enquiries/normalize";

export type EnquiryCrmDto = {
  status: string;
  priority: string;
  assignedStaffId: string | null;
  assignedAt: string | null;
  lastContactedAt: string | null;
  nextFollowUpAt: string | null;
  closedAt: string | null;
  closureReason: string | null;
  convertedAt: string | null;
  externalBookingReference: string | null;
  version: number;
  updatedAt: string;
};

function crmToDto(crm: ReturnType<typeof normalizeCrmMeta>): EnquiryCrmDto {
  const iso = (d: Date | null) => (d ? d.toISOString() : null);
  return {
    status: crm.status,
    priority: crm.priority,
    assignedStaffId: crm.assignedStaffId,
    assignedAt: iso(crm.assignedAt),
    lastContactedAt: iso(crm.lastContactedAt),
    nextFollowUpAt: iso(crm.nextFollowUpAt),
    closedAt: iso(crm.closedAt),
    closureReason: crm.closureReason,
    convertedAt: iso(crm.convertedAt),
    externalBookingReference: crm.externalBookingReference,
    version: crm.version,
    updatedAt: crm.updatedAt.toISOString(),
  };
}

export type EnquiryListRow = {
  id: string;
  code: string;
  guestDisplay: string;
  phone: string | null;
  roomTitle: string | null;
  checkIn: string;
  checkOut: string;
  guests: number;
  channel: string;
  createdAt: string;
  status: string;
  priority: string;
  assignedStaffId: string | null;
  nextFollowUpAt: string | null;
  lastUpdated: string;
  updatedAt: string;
};

export type EnquiryDetailDto = {
  id: string;
  code: string;
  locale: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  roomSlug: string | null;
  roomTitle: string | null;
  priceDisplay: number | null;
  currency: string | null;
  channel: string;
  createdAt: string;
  crm: EnquiryCrmDto;
  guest?: {
    name: string;
    email: string | null;
    phone: string | null;
  };
};

export function toListRow(doc: RawEnquiryDoc, includePii: boolean): EnquiryListRow {
  const crm = normalizeCrmMeta(doc.crm);
  return {
    id: String(doc._id),
    code: doc.code,
    guestDisplay: includePii ? doc.guestName : "Guest (restricted)",
    phone: includePii ? (doc.phone ?? null) : null,
    roomTitle: doc.roomTitle ?? null,
    checkIn: doc.checkIn,
    checkOut: doc.checkOut,
    guests: doc.guests,
    channel: doc.channel,
    createdAt: doc.createdAt.toISOString(),
    status: crm.status,
    priority: crm.priority,
    assignedStaffId: crm.assignedStaffId,
    nextFollowUpAt: crm.nextFollowUpAt ? new Date(crm.nextFollowUpAt).toISOString() : null,
    updatedAt: crm.updatedAt.toISOString(),
    lastUpdated: crm.updatedAt.toISOString(),
  };
}

export function toDetailDto(doc: RawEnquiryDoc, includePii: boolean): EnquiryDetailDto {
  const crm = normalizeCrmMeta(doc.crm);
  const base: EnquiryDetailDto = {
    id: String(doc._id),
    code: doc.code,
    locale: String(doc.locale),
    checkIn: doc.checkIn,
    checkOut: doc.checkOut,
    guests: doc.guests,
    roomSlug: doc.roomSlug ?? null,
    roomTitle: doc.roomTitle ?? null,
    priceDisplay: typeof doc.priceDisplay === "number" ? doc.priceDisplay : null,
    currency: doc.currency ?? null,
    channel: doc.channel,
    createdAt: doc.createdAt.toISOString(),
    crm: crmToDto(crm),
  };
  if (includePii) {
    base.guest = {
      name: doc.guestName,
      email: doc.email ?? null,
      phone: doc.phone ?? null,
    };
  }
  return base;
}