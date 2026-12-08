import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { registerWalkIn } from "@/server/services/dining-operations";

const walkInSchema = z
  .object({
    tableId: z.string().min(1),
    guestCount: z.number().int().min(1),
    guestDisplayName: z.string().max(120).optional(),
  })
  .strict();

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:seating:manage", req);
    const parsed = walkInSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Invalid walk-in.", requestId, 422);
    const session = await registerWalkIn({ ...parsed.data, actorId: user.id, requestId });
    return jsonSuccess({ session }, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}