import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { listStaffSecurityEvents } from "@/server/repositories/staff-security-events";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireStaffPermission("staff:security:read", req);
    const url = new URL(req.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "30");
    const targetUserId = url.searchParams.get("targetUserId") ?? undefined;
    const eventType = url.searchParams.get("eventType") ?? undefined;
    return jsonSuccess(
      await listStaffSecurityEvents({ page, pageSize, targetUserId, eventType }),
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}