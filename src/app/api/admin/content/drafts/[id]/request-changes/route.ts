import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { requestDraftChanges } from "@/server/services/website-content-cms";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("content:approve", req);
    const { id } = await params;
    const body = (await req.json()) as { note?: string };
    const draft = await requestDraftChanges(id, user.id, body.note ?? "");
    return jsonSuccess({ draft }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}