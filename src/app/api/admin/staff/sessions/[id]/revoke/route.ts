import { getRequestId, jsonError, jsonSuccess, mapThrownError, DomainError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { revokeStaffSession, getStaffSession } from "@/server/repositories/staff-sessions";
import { recordStaffSecurityEvent } from "@/server/repositories/staff-security-events";
import { staffStepUpSchema } from "@/lib/validation/staff";
import { requireStaffStepUp } from "@/lib/staff/require-step-up";
import { staffTargetRequiresStepUp } from "@/lib/staff/sensitive-staff-step-up";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { ObjectId } from "mongodb";
import type { UserRole } from "@/lib/auth/roles";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:sessions:revoke", req);
    const { id } = await ctx.params;
    const session = await getStaffSession(id);
    if (!session) throw new DomainError("NOT_FOUND", "Session not found.", 404);

    const db = await getDb();
    const target = await db.collection(COLLECTIONS.users).findOne(
      { _id: new ObjectId(session.userId) },
      { projection: { role: 1 } },
    );
    if (!target) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);

    if (staffTargetRequiresStepUp(target.role as UserRole)) {
      const body = await req.json().catch(() => ({}));
      const stepUp = staffStepUpSchema.safeParse(body);
      if (!stepUp.success) {
        return jsonError("VALIDATION_ERROR", "Step-up confirmation required for privileged session revocation.", requestId, 422);
      }
      await requireStaffStepUp(actor, "staff.session.revoke", {
        confirmPassword: stepUp.data.confirmPassword,
        confirmOtp: stepUp.data.confirmOtp,
      });
    }

    const ok = await revokeStaffSession(id, actor.id);
    await recordStaffSecurityEvent({
      eventType: "staff.session.revoked",
      actorId: actor.id,
      targetUserId: session.userId,
      outcome: ok ? "success" : "failure",
      metadata: { sessionId: id },
      requestId,
    });
    if (ok) {
      const { emitNotificationEvent } = await import("@/server/services/notifications/emit");
      const { scheduleNotificationProcessing } = await import("@/server/services/notifications/schedule");
      await emitNotificationEvent({
        eventType: "security.session.revoked",
        entityType: "staff_user",
        entityId: session.userId,
        actorId: session.userId,
        payload: { sessionId: id },
      });
      scheduleNotificationProcessing();
    }
    return jsonSuccess({ revoked: ok }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}