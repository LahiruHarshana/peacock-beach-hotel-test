import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { initiateStaffPasswordReset } from "@/server/services/staff-admin";
import { staffStepUpSchema } from "@/lib/validation/staff";
import { requireStaffStepUp } from "@/lib/staff/require-step-up";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:password-reset", req);
    const { id } = await ctx.params;
    const body = await req.json().catch(() => ({}));
    const parsed = staffStepUpSchema.safeParse(body);
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Password confirmation required for admin reset.", requestId, 422);
    await requireStaffStepUp(actor, "staff.password-reset", {
      confirmPassword: parsed.data.confirmPassword,
      confirmOtp: parsed.data.confirmOtp,
    });
    const result = await initiateStaffPasswordReset({
      id,
      actorId: actor.id,
      actorRole: actor.role,
      requestId,
    });
    return jsonSuccess(result, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}