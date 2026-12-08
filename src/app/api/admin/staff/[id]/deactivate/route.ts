import { ObjectId } from "mongodb";
import { getRequestId, jsonError, jsonSuccess, mapThrownError, DomainError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { staffPrivilegedActionSchema } from "@/lib/validation/staff";
import { setStaffAccountStatus } from "@/server/services/staff-admin";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { requireStaffStepUp } from "@/lib/staff/require-step-up";
import { staffTargetRequiresStepUp } from "@/lib/staff/sensitive-staff-step-up";
import type { UserRole } from "@/lib/auth/roles";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:deactivate", req);
    const { id } = await ctx.params;
    const parsed = staffPrivilegedActionSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check deactivation payload.", requestId, 422);

    if (!ObjectId.isValid(id)) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
    const db = await getDb();
    const target = await db.collection(COLLECTIONS.users).findOne({ _id: new ObjectId(id) }, { projection: { role: 1 } });
    if (!target) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
    if (staffTargetRequiresStepUp(target.role as UserRole)) {
      if (!parsed.data.confirmPassword) {
        throw new DomainError("VALIDATION_ERROR", "Password confirmation required for privileged account deactivation.", 422);
      }
      await requireStaffStepUp(actor, "staff.deactivate", {
        confirmPassword: parsed.data.confirmPassword,
        confirmOtp: parsed.data.confirmOtp,
      });
    }
    const staff = await setStaffAccountStatus({
      id,
      status: "INACTIVE",
      version: parsed.data.version,
      actorId: actor.id,
      actorRole: actor.role,
      requestId,
    });
    return jsonSuccess(staff, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}