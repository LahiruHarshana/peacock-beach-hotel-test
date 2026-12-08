import { z } from "zod";
import { normalizeAnalyticsRange } from "@/lib/analytics/date-range";

export const analyticsQuerySchema = z.object({
  preset: z.string().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  compare: z
    .union([z.literal("1"), z.literal("true"), z.literal("0"), z.literal("false")])
    .optional()
    .transform((v) => v === "1" || v === "true"),
});

export function parseAnalyticsRange(searchParams: URLSearchParams) {
  const parsed = analyticsQuerySchema.safeParse({
    preset: searchParams.get("preset") ?? undefined,
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
    compare: searchParams.get("compare") ?? undefined,
  });
  if (!parsed.success) {
    return normalizeAnalyticsRange({ preset: "last_30_days", compare: false });
  }
  return normalizeAnalyticsRange({
    preset: parsed.data.preset,
    from: parsed.data.from,
    to: parsed.data.to,
    compare: parsed.data.compare,
  });
}