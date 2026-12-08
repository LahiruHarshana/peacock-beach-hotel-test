import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { closeTableSession } from "@/server/services/dining-operations";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:seating:manage", req);
    const { id } = await params;
    const session = await closeTableSession({ sessionId: id, actorId: user.id, requestId });
    return jsonSuccess({ session }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}