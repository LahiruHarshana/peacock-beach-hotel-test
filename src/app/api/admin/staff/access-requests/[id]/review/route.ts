import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { z } from "zod";
import { reviewAccessRequest } from "@/server/services/staff-access-requests";

const schema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  decisionReason: z.string().min(3).max(2000),
  version: z.number().int().min(1),
  confirmPassword: z.string().min(8).max(128),
  confirmOtp: z.string().max(32).optional(),
});

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const requestId = getRequestId();
  try {
    const actor = await requireAdminPermission("staff:access-requests:review", req);
    const { id } = await ctx.params;
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check review fields.", requestId, 422);
    const row = await reviewAccessRequest({
      id,
      ...parsed.data,
      reviewerId: actor.id,
      reviewerRole: actor.role,
      reviewerEmail: actor.email,
    });
    return jsonSuccess(row, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}