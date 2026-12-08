import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { versionBodySchema } from "@/lib/validation/staff";
import { setStaffAccountStatus } from "@/server/services/staff-admin";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:activate", req);
    const { id } = await ctx.params;
    const parsed = versionBodySchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Version required.", requestId, 422);
    const staff = await setStaffAccountStatus({
      id,
      status: "ACTIVE",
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