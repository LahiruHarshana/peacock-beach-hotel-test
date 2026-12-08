import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { updateStaffSchema } from "@/lib/validation/staff";
import { getStaffById, updateStaffProfile } from "@/server/services/staff-admin";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    await requireStaffPermission("staff:read", req);
    const { id } = await ctx.params;
    const staff = await getStaffById(id);
    if (!staff) return jsonError("NOT_FOUND", "Staff account not found.", requestId, 404);
    return jsonSuccess(staff, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:update", req);
    const { id } = await ctx.params;
    const parsed = updateStaffSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check profile fields.", requestId, 422);
    const staff = await updateStaffProfile(id, { ...parsed.data, actorId: actor.id, requestId });
    return jsonSuccess(staff, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}