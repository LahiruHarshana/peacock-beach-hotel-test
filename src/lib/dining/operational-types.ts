export const TABLE_OPERATIONAL_STATUSES = ["AVAILABLE", "OCCUPIED", "CLEANING", "UNAVAILABLE"] as const;
export type TableOperationalStatus = (typeof TABLE_OPERATIONAL_STATUSES)[number];

export const TABLE_SESSION_STATUSES = ["ACTIVE", "CLOSED", "CANCELLED"] as const;
export type TableSessionStatus = (typeof TABLE_SESSION_STATUSES)[number];

export const TABLE_SESSION_SOURCES = ["RESERVATION", "WALK_IN"] as const;
export type TableSessionSource = (typeof TABLE_SESSION_SOURCES)[number];

export const WAITLIST_STATUSES = ["WAITING", "NOTIFIED", "SEATED", "CANCELLED", "LEFT"] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

export function normalizeTableOperationalStatus(
  value: string | undefined,
  tableActive: boolean,
): TableOperationalStatus {
  if (!tableActive) return "UNAVAILABLE";
  if (!value) return "AVAILABLE";
  const upper = value.toUpperCase();
  if ((TABLE_OPERATIONAL_STATUSES as readonly string[]).includes(upper)) {
    return upper as TableOperationalStatus;
  }
  return "AVAILABLE";
}