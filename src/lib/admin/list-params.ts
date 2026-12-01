import { z } from "zod";

export const adminPageSchema = z.coerce.number().int().min(1).max(500).default(1);
export const adminPageSizeSchema = z.coerce.number().int().min(5).max(50).default(20);

export const adminSearchSchema = z.string().trim().max(120).optional();

export const adminSortDirSchema = z.enum(["asc", "desc"]).default("desc");

export function parseAdminListParams<T extends z.ZodTypeAny>(
  searchParams: Record<string, string | string[] | undefined>,
  extra: T,
) {
  const raw = Object.fromEntries(
    Object.entries(searchParams).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
  return z
    .object({
      page: adminPageSchema,
      pageSize: adminPageSizeSchema,
      q: adminSearchSchema,
    })
    .and(extra)
    .safeParse(raw);
}

export function escapeRegexLiteral(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}