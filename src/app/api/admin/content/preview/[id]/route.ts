import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { getContentPreview } from "@/server/services/website-content-cms";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: Request, { params }: Params) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("content:read", req);
    const { id } = await params;
    const preview = await getContentPreview(id);
    return jsonSuccess({ preview }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}