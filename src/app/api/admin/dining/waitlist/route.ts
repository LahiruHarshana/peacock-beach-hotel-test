import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { listWaitlistQueue } from "@/server/repositories/dining-waitlist";
import { addWaitlistParty } from "@/server/services/dining-operations";

const addSchema = z
  .object({
    partySize: z.number().int().min(1),
    guestDisplayName: z.string().max(120).optional(),
    notes: z.string().max(500).optional(),
    estimatedWaitMinutes: z.number().int().min(0).max(600).optional(),
  })
  .strict();

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireDiningPermission("dining:waitlist:manage", req);
    const items = await listWaitlistQueue(true);
    return jsonSuccess({ items }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:waitlist:manage", req);
    const parsed = addSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Invalid waitlist entry.", requestId, 422);
    const entry = await addWaitlistParty({ ...parsed.data, actorId: user.id });
    return jsonSuccess({ entry }, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}