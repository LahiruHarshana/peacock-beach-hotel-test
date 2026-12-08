/** Hotel business timezone for admin operational metrics (Asia/Colombo). */
export const ADMIN_HOTEL_TIMEZONE = "Asia/Colombo";

export function hotelTodayDateString(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ADMIN_HOTEL_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Minutes after midnight in Asia/Colombo for operational “now”. */
export function hotelNowMinutes(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: ADMIN_HOTEL_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function formatHotelDateTime(value: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ADMIN_HOTEL_TIMEZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}