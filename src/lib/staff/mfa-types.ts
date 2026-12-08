import type { ObjectId } from "mongodb";

export type StaffMfaCredentialDoc = {
  _id: ObjectId;
  userId: string;
  enabled: boolean;
  secretCiphertext?: string;
  pendingSecretCiphertext?: string;
  recoveryCodeHashes: string[];
  enrolledAt?: Date;
  updatedAt: Date;
};

export type StaffMfaLoginChallengeDoc = {
  _id: ObjectId;
  userId: string;
  expiresAt: Date;
  attempts: number;
  createdAt: Date;
};

export type StaffAccessRequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export type StaffAccessRequestDoc = {
  _id: ObjectId;
  requesterId: string;
  requestedRole: string;
  currentRole: string;
  reason: string;
  status: StaffAccessRequestStatus;
  reviewerId?: string;
  decisionReason?: string;
  version: number;
  createdAt: Date;
  reviewedAt?: Date;
  updatedAt: Date;
};