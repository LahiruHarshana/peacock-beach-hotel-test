import { ObjectId } from "mongodb";
import { getRequestId, jsonError, jsonSuccess, mapThrownError, DomainError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { assignRoleSchema } from "@/lib/validation/staff";
import { assignStaffRole } from "@/server/services/staff-admin";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { requireStaffStepUp } from "@/lib/staff/require-step-up";
import { roleChangeRequiresStepUp } from "@/lib/staff/sensitive-staff-step-up";
import type { UserRole } from "@/lib/auth/roles";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:roles:assign", req);
    const { id } = await ctx.params;
    const parsed = assignRoleSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check role assignment.", requestId, 422);

    if (!ObjectId.isValid(id)) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
    const db = await getDb();
    const current = await db.collection(COLLECTIONS.users).findOne(
      { _id: new ObjectId(id) },
      { projection: { role: 1 } },
    );
    if (!current) throw new DomainError("NOT_FOUND", "Staff account not found.", 404);
    const currentRole = current.role as UserRole;
    if (roleChangeRequiresStepUp(currentRole, parsed.data.role)) {
      if (!parsed.data.confirmPassword) {
        throw new DomainError("VALIDATION_ERROR", "Password confirmation required for this role change.", 422);
      }
      await requireStaffStepUp(actor, "staff.role.assign", {
        confirmPassword: parsed.data.confirmPassword,
        confirmOtp: parsed.data.confirmOtp,
      });
    }

    const staff = await assignStaffRole({
      id,
      role: parsed.data.role,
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