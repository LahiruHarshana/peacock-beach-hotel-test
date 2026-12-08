import { z } from "zod";
import { ROLES } from "@/lib/auth/roles";

export const staffListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  q: z.string().optional(),
  role: z.enum(ROLES).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  departmentId: z.string().optional(),
});

export const createStaffSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(120),
  role: z.enum(ROLES),
  phone: z.string().max(40).optional(),
  employeeCode: z.string().max(40).optional(),
  departmentId: z.string().optional(),
  jobTitle: z.string().max(120).optional(),
});

export const updateStaffSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  phone: z.string().max(40).optional(),
  employeeCode: z.string().max(40).optional(),
  departmentId: z.string().nullable().optional(),
  jobTitle: z.string().max(120).optional(),
  version: z.number().int().min(1),
});

export const staffStepUpSchema = z.object({
  confirmPassword: z.string().min(8).max(128),
  confirmOtp: z.string().min(6).max(32).optional(),
});

export const assignRoleSchema = z.object({
  role: z.enum(ROLES),
  version: z.number().int().min(1),
  confirmPassword: z.string().min(8).max(128).optional(),
  confirmOtp: z.string().min(6).max(32).optional(),
});

export const staffPrivilegedActionSchema = z.object({
  version: z.number().int().min(1),
  confirmPassword: z.string().min(8).max(128).optional(),
  confirmOtp: z.string().min(6).max(32).optional(),
});

export const versionBodySchema = z.object({
  version: z.number().int().min(1),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(8).max(128),
  newPassword: z.string().min(10).max(128),
});

export const completeResetSchema = z.object({
  token: z.string().min(16),
  newPassword: z.string().min(10).max(128),
});

export const departmentCreateSchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(500).optional(),
  active: z.boolean().optional(),
});

export const departmentUpdateSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  description: z.string().max(500).optional(),
  active: z.boolean().optional(),
  version: z.number().int().min(1),
});