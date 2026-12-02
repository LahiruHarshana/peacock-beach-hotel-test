import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { restoreRevisionAsDraft } from "@/server/services/website-content-cms";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("content:write", req);
    const { id } = await params;
    const draft = await restoreRevisionAsDraft({ revisionId: id, actorId: user.id, role: user.role });
    return jsonSuccess({ draft }, requestId, 201);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}