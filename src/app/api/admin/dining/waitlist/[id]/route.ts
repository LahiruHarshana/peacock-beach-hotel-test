import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { updateWaitlistParty } from "@/server/services/dining-operations";
import { WAITLIST_STATUSES } from "@/lib/dining/operational-types";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z
  .object({
    version: z.number().int().min(1),
    guestDisplayName: z.string().max(120).optional(),
    notes: z.string().max(500).optional(),
    estimatedWaitMinutes: z.number().int().min(0).max(600).optional(),
    status: z.enum(WAITLIST_STATUSES).optional(),
  })
  .strict();

export async function PATCH(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:waitlist:manage", req);
    const { id } = await params;
    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Invalid waitlist update.", requestId, 422);
    const entry = await updateWaitlistParty(id, parsed.data);
    void user;
    return jsonSuccess({ entry }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}