import type { ObjectId } from "mongodb";
import type { UserRole } from "@/lib/auth/roles";

export type AccountStatus = "ACTIVE" | "INACTIVE";

export type StaffUserDoc = {
  _id: ObjectId;
  emailNormalized: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  employeeCode?: string;
  departmentId?: string;
  jobTitle?: string;
  role: UserRole;
  status: AccountStatus;
  passwordHash?: string;
  passwordChangedAt?: Date;
  mustChangePassword?: boolean;
  lastLoginAt?: Date;
  lastActivityAt?: Date;
  tokenVersion: number;
  failedLoginCount?: number;
  lockedUntil?: Date | null;
  createdBy?: string;
  updatedBy?: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type StaffDepartmentDoc = {
  _id: ObjectId;
  name: string;
  slug: string;
  description?: string;
  active: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type StaffSessionStatus = "ACTIVE" | "REVOKED" | "EXPIRED";

export type StaffSessionDoc = {
  _id: ObjectId;
  userId: string;
  status: StaffSessionStatus;
  tokenVersion: number;
  userAgent?: string;
  ipHint?: string;
  createdAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
  revokedAt?: Date;
  revokedBy?: string;
};

export type StaffSecurityEventDoc = {
  _id: ObjectId;
  eventType: string;
  actorId?: string;
  targetUserId?: string;
  requestId?: string;
  outcome: "success" | "failure" | "blocked";
  previousState?: string;
  newState?: string;
  metadata?: Record<string, string | number | boolean | null>;
  at: Date;
};

export type StaffPasswordResetTokenDoc = {
  _id: ObjectId;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
  createdBy: string;
  createdAt: Date;
};