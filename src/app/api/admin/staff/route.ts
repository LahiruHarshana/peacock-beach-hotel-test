import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { createStaffSchema, staffListQuerySchema } from "@/lib/validation/staff";
import { createStaffAccount, listStaff } from "@/server/services/staff-admin";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireStaffPermission("staff:read", req);
    const url = new URL(req.url);
    const parsed = staffListQuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Invalid filters.", requestId, 422);
    return jsonSuccess(await listStaff(parsed.data), requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:create", req);
    const parsed = createStaffSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check staff details.", requestId, 422);
    const result = await createStaffAccount({
      ...parsed.data,
      actorId: actor.id,
      actorRole: actor.role,
      requestId,
    });
    return jsonSuccess(result, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}