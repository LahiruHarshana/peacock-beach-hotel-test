import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { acknowledgeWebsiteOrder } from "@/server/services/dining-operations";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:orders:write", req);
    const { id } = await params;
    const saved = await acknowledgeWebsiteOrder({ id, actorId: user.id, requestId });
    return jsonSuccess(
      {
        id,
        version: saved.version,
        acknowledgedAt: saved.acknowledgedAt?.toISOString() ?? null,
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}