import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { ROLES } from "@/lib/auth/roles";
import { z } from "zod";
import { createAccessRequest, listAccessRequests } from "@/server/services/staff-access-requests";

const createSchema = z.object({
  requestedRole: z.enum(ROLES),
  reason: z.string().min(10).max(2000),
});

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("staff:access-requests:submit", req);
    return jsonSuccess(
      await listAccessRequests({ page: 1, pageSize: 50, requesterId: user.id }),
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("staff:access-requests:submit", req);
    const parsed = createSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check request fields.", requestId, 422);
    const row = await createAccessRequest({
      requesterId: user.id,
      requesterRole: user.role,
      requestedRole: parsed.data.requestedRole,
      reason: parsed.data.reason,
    });
    return jsonSuccess(row, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}