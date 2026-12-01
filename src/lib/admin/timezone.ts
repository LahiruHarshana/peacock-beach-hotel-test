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

export function formatHotelDateTime(value: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: ADMIN_HOTEL_TIMEZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}