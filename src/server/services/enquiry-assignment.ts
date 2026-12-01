import "server-only";
import { ObjectId } from "mongodb";
import { DomainError } from "@/lib/errors/api";
import { isStaffEligibleForEnquiryAssignment } from "@/server/repositories/users";

export async function assertAssignableStaffId(staffId: string | null): Promise<void> {
  if (staffId === null) return;
  if (!ObjectId.isValid(staffId)) {
    throw new DomainError("VALIDATION_ERROR", "Invalid staff identifier.", 422);
  }
  const eligible = await isStaffEligibleForEnquiryAssignment(staffId);
  if (!eligible) {
    throw new DomainError("VALIDATION_ERROR", "Selected staff member is not eligible for assignment.", 422);
  }
}