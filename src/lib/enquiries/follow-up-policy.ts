import { isClosedStatus } from "@/lib/enquiries/transitions";
import type { EnquiryStatus } from "@/lib/enquiries/types";

/**
 * Earliest PENDING follow-up due date for open enquiries; null when closed or none pending.
 */
export function resolveNextFollowUpAt(status: EnquiryStatus, pendingDueDates: Date[]): Date | null {
  if (isClosedStatus(status)) return null;
  if (pendingDueDates.length === 0) return null;
  const sorted = [...pendingDueDates].sort((a, b) => a.getTime() - b.getTime());
  return sorted[0] ?? null;
}

/** Asia/Colombo calendar day string (YYYY-MM-DD) for a UTC instant. */
export function colomboDayKey(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    instant,
  );
}

export function isFollowUpOverdueColombo(dueAt: Date, now: Date): boolean {
  return dueAt.getTime() < now.getTime();
}