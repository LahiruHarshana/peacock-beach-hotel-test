import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("staff:access-requests:review", req);
    const { listAccessRequests } = await import("@/server/services/staff-access-requests");
    const url = new URL(req.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "30");
    const status = url.searchParams.get("status") as "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" | null;
    return jsonSuccess(
      await listAccessRequests({ page, pageSize, status: status ?? undefined }),
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}