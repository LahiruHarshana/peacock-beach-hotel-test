import { z } from "zod";
import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { seatWaitlistPartyTransactional } from "@/server/services/dining-operations";

type Params = { params: Promise<{ id: string }> };

const seatSchema = z.object({ tableId: z.string().min(1) }).strict();

export async function POST(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:waitlist:manage", req);
    const { id } = await params;
    const parsed = seatSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "tableId is required.", requestId, 422);
    const result = await seatWaitlistPartyTransactional({
      id,
      tableId: parsed.data.tableId,
      actorId: user.id,
      requestId,
    });
    return jsonSuccess(result, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}