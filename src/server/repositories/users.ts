import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { roleHasPermission, type UserRole } from "@/lib/auth/roles";

export type StaffRecord = {
  _id: ObjectId;
  emailNormalized: string;
  name?: string;
  role: UserRole;
  status: string;
  tokenVersion?: number;
  version?: number;
  departmentId?: string;
  jobTitle?: string;
  lastLoginAt?: Date;
  mustChangePassword?: boolean;
  lockedUntil?: Date | null;
};

export type AssignableStaffRow = {
  id: string;
  name: string;
  email: string;
};

function canReceiveEnquiryAssignment(role: UserRole): boolean {
  return roleHasPermission(role, "enquiries:follow-ups") || roleHasPermission(role, "enquiries:assign");
}

export async function listAssignableStaff(): Promise<AssignableStaffRow[]> {
  const db = await getDb();
  const rows = await db
    .collection<StaffRecord>(COLLECTIONS.users)
    .find({ status: "ACTIVE" }, { projection: { name: 1, emailNormalized: 1, role: 1 } })
    .sort({ name: 1 })
    .toArray();
  return rows
    .filter((row) => canReceiveEnquiryAssignment(row.role))
    .map((row) => ({
      id: String(row._id),
      name: row.name?.trim() || row.emailNormalized,
      email: row.emailNormalized,
    }));
}

export async function findStaffById(id: string): Promise<StaffRecord | null> {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  return db.collection<StaffRecord>(COLLECTIONS.users).findOne(
    { _id: new ObjectId(id) },
    {
      projection: {
        emailNormalized: 1,
        name: 1,
        role: 1,
        status: 1,
        tokenVersion: 1,
        mustChangePassword: 1,
        version: 1,
      },
    },
  );
}

export async function isStaffEligibleForEnquiryAssignment(staffId: string): Promise<boolean> {
  const record = await findStaffById(staffId);
  if (!record || record.status !== "ACTIVE") return false;
  return canReceiveEnquiryAssignment(record.role);
}