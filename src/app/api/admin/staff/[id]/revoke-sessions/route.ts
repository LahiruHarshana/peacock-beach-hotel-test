import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { staffStepUpSchema } from "@/lib/validation/staff";
import { requireStaffStepUp } from "@/lib/staff/require-step-up";
import { staffTargetRequiresStepUp } from "@/lib/staff/sensitive-staff-step-up";
import type { UserRole } from "@/lib/auth/roles";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { ObjectId } from "mongodb";
import { runInTransaction } from "@/lib/db/transaction";
import { DomainError } from "@/lib/errors/api";
import { revokeAllStaffSessions } from "@/server/repositories/staff-sessions";
import { recordStaffSecurityEvent } from "@/server/repositories/staff-security-events";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:sessions:revoke", req);
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const stepUp = staffStepUpSchema.safeParse(body);
  const db = await getDb();
    const user = await db.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(id) }, { projection: { role: 1 } });
    if (!user) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
    if (staffTargetRequiresStepUp(user.role as UserRole)) {
      if (!stepUp.success) throw new DomainError("VALIDATION_ERROR", "Step-up confirmation required.", 422);
      await requireStaffStepUp(actor, "staff.sessions.revoke_all", {
        confirmPassword: stepUp.data.confirmPassword,
        confirmOtp: stepUp.data.confirmOtp,
      });
    }
    const count = await runInTransaction(async ({ session }) => {
      const dbTx = await getDb();
      const locked = await dbTx.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(id) }, { session });
      if (!locked) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
      const revoked = await revokeAllStaffSessions(id, actor.id, undefined, session);
      await dbTx.collection(COLLECTIONS.users).updateOne(
        { _id: locked._id },
        { $inc: { tokenVersion: 1, version: 1 }, $set: { updatedAt: new Date() } },
        { session },
      );
      await recordStaffSecurityEvent(
        {
          eventType: "staff.sessions.revoked_all",
          actorId: actor.id,
          targetUserId: id,
          outcome: "success",
          metadata: { count: revoked },
          requestId,
        },
        session,
      );
      return revoked;
    });
    return jsonSuccess({ revoked: count }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}