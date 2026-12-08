import { ADMIN_HOTEL_TIMEZONE } from "@/lib/admin/timezone";
import { DomainError } from "@/lib/errors/api";

export const ANALYTICS_MAX_RANGE_DAYS = 366;

export type AnalyticsDatePreset =
  | "today"
  | "yesterday"
  | "last_7_days"
  | "last_30_days"
  | "this_month"
  | "previous_month"
  | "this_year"
  | "custom";

export type NormalizedAnalyticsRange = {
  preset: AnalyticsDatePreset;
  from: string;
  to: string;
  /** Previous period with equal inclusive day count when comparison is enabled. */
  compareFrom?: string;
  compareTo?: string;
};

function colomboYmd(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ADMIN_HOTEL_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function parseYmd(ymd: string): { y: number; m: number; d: number } {
  const [y, m, d] = ymd.split("-").map((v) => Number(v));
  if (!y || !m || !d) throw new DomainError("VALIDATION_ERROR", "Invalid date.", 422);
  return { y, m, d };
}

/** Add days in UTC noon to avoid DST edge cases when formatting back to Colombo. */
function addDaysYmd(ymd: string, delta: number): string {
  const { y, m, d } = parseYmd(ymd);
  const utc = new Date(Date.UTC(y, m - 1, d, 12));
  utc.setUTCDate(utc.getUTCDate() + delta);
  return utc.toISOString().slice(0, 10);
}

function daySpanInclusive(from: string, to: string): number {
  const { y: y1, m: m1, d: d1 } = parseYmd(from);
  const { y: y2, m: m2, d: d2 } = parseYmd(to);
  const a = Date.UTC(y1, m1 - 1, d1);
  const b = Date.UTC(y2, m2 - 1, d2);
  if (b < a) throw new DomainError("VALIDATION_ERROR", "End date must be on or after start date.", 422);
  return Math.floor((b - a) / 86_400_000) + 1;
}

export function utcBoundsForColomboRange(from: string, to: string): { start: Date; end: Date } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    throw new DomainError("VALIDATION_ERROR", "Dates must be YYYY-MM-DD.", 422);
  }
  const span = daySpanInclusive(from, to);
  if (span > ANALYTICS_MAX_RANGE_DAYS) {
    throw new DomainError("VALIDATION_ERROR", `Date range cannot exceed ${ANALYTICS_MAX_RANGE_DAYS} days.`, 422);
  }
  return {
    start: new Date(`${from}T00:00:00.000Z`),
    end: new Date(`${to}T23:59:59.999Z`),
  };
}

function monthStartYmd(ref: Date): string {
  const ymd = colomboYmd(ref);
  return `${ymd.slice(0, 7)}-01`;
}

function previousMonthBounds(ref: Date): { from: string; to: string } {
  const ymd = colomboYmd(ref);
  const [y, m] = ymd.split("-").map(Number);
  const prev = new Date(Date.UTC(y!, m! - 2, 1, 12));
  const from = `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, "0")}-01`;
  const endDay = new Date(Date.UTC(y!, m! - 1, 0, 12));
  const to = endDay.toISOString().slice(0, 10);
  return { from, to };
}

export function normalizeAnalyticsRange(input: {
  preset?: string;
  from?: string;
  to?: string;
  compare?: boolean;
  now?: Date;
}): NormalizedAnalyticsRange {
  const now = input.now ?? new Date();
  const today = colomboYmd(now);
  let preset = (input.preset ?? "last_30_days") as AnalyticsDatePreset;
  let from = input.from?.trim();
  let to = input.to?.trim();

  switch (preset) {
    case "today":
      from = to = today;
      break;
    case "yesterday":
      from = to = addDaysYmd(today, -1);
      break;
    case "last_7_days":
      from = addDaysYmd(today, -6);
      to = today;
      break;
    case "last_30_days":
      from = addDaysYmd(today, -29);
      to = today;
      break;
    case "this_month":
      from = monthStartYmd(now);
      to = today;
      break;
    case "previous_month": {
      const bounds = previousMonthBounds(now);
      from = bounds.from;
      to = bounds.to;
      break;
    }
    case "this_year":
      from = `${today.slice(0, 4)}-01-01`;
      to = today;
      break;
    case "custom":
      if (!from || !to) throw new DomainError("VALIDATION_ERROR", "Custom range requires from and to.", 422);
      break;
    default:
      preset = "last_30_days";
      from = addDaysYmd(today, -29);
      to = today;
  }

  if (!from || !to) throw new DomainError("VALIDATION_ERROR", "Date range could not be resolved.", 422);
  utcBoundsForColomboRange(from, to);

  let compareFrom: string | undefined;
  let compareTo: string | undefined;
  if (input.compare) {
    const span = daySpanInclusive(from, to);
    compareTo = addDaysYmd(from, -1);
    compareFrom = addDaysYmd(compareTo, -(span - 1));
  }

  return { preset, from, to, compareFrom, compareTo };
}