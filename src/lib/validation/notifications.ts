import { z } from "zod";

export const notificationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  status: z.enum(["all", "unread", "read", "archived"]).default("all"),
  category: z
    .enum(["enquiry", "reservation", "order", "content", "media", "staff", "security", "reminder", "ALL"])
    .optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT", "ALL"]).optional(),
  q: z.string().trim().max(120).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export const notificationPatchSchema = z
  .object({
    read: z.boolean().optional(),
    archived: z.boolean().optional(),
  })
  .refine((v) => v.read !== undefined || v.archived !== undefined, { message: "No changes requested." });

export const notificationBulkSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  action: z.enum(["read", "unread", "archive", "restore"]),
});

export const notificationPreferencesPatchSchema = z.object({
  version: z.number().int().min(1),
  categories: z.record(
    z.string(),
    z.object({ inApp: z.boolean(), email: z.boolean() }).partial(),
  ).optional(),
  events: z.record(
    z.string(),
    z.object({ inApp: z.boolean(), email: z.boolean() }).partial(),
  ).optional(),
  quietHours: z
    .object({
      start: z.string().regex(/^\d{2}:\d{2}$/),
      end: z.string().regex(/^\d{2}:\d{2}$/),
      timezone: z.string().default("Asia/Colombo"),
    })
    .nullable()
    .optional(),
});

export const notificationRulePatchSchema = z.object({
  version: z.number().int().min(1),
  enabled: z.boolean().optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  recipientRoles: z.array(z.string()).optional(),
  deliveryChannels: z.array(z.enum(["IN_APP", "EMAIL", "SMS", "WHATSAPP", "TELEGRAM", "PUSH"])).optional(),
  confirmPassword: z.string().min(1).optional(),
  confirmOtp: z.string().optional(),
});