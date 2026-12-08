import "server-only";
import type { ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type { StaffUserDoc } from "@/lib/staff/types";

export async function countActiveOwners(session?: ClientSession) {
  const db = await getDb();
  return db.collection(COLLECTIONS.users).countDocuments({ role: "OWNER", status: "ACTIVE" }, session ? { session } : undefined);
}

export async function assertOwnerMutationAllowed(
  target: Pick<StaffUserDoc, "role" | "status" | "_id">,
  next: { role?: string; status?: string },
  session?: ClientSession,
) {
  const demotingOwner = target.role === "OWNER" && next.role !== undefined && next.role !== "OWNER";
  const deactivatingOwner = target.role === "OWNER" && next.status === "INACTIVE";
  if (!demotingOwner && !deactivatingOwner) return;

  const owners = await countActiveOwners(session);
  const stillOwner =
    target.role === "OWNER" &&
    (next.role === undefined || next.role === "OWNER") &&
    (next.status === undefined || next.status === "ACTIVE");
  const remaining = stillOwner ? owners : owners - 1;
  if (remaining < 1) {
    throw new DomainError("CONFLICT", "At least one active OWNER account must remain.", 409);
  }
}

export function assertRoleAssignmentAllowed(actorRole: string, nextRole: string, targetId: string, actorId: string) {
  if (nextRole === "OWNER" && actorRole !== "OWNER") {
    throw new DomainError("FORBIDDEN", "Only an OWNER may assign the OWNER role.", 403);
  }
  if (targetId && targetId === actorId && nextRole !== actorRole) {
    throw new DomainError("FORBIDDEN", "You cannot change your own role.", 403);
  }
}