import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireStaffPermission } from "@/lib/auth/staff-permissions";
import { listStaffSessions } from "@/server/repositories/staff-sessions";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const actor = await requireStaffPermission("staff:sessions:read", req);
    const url = new URL(req.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "30");
    const userId = url.searchParams.get("userId") ?? undefined;
    const status = (url.searchParams.get("status") as "ACTIVE" | "REVOKED" | "EXPIRED" | null) ?? undefined;
    const result = await listStaffSessions({ page, pageSize, userId, status });
    const db = await getDb();
    const userIds = [...new Set(result.items.map((row) => row.userId))];
    const { ObjectId } = await import("mongodb");
    const objectIds = userIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id));
    const users = await db
      .collection(COLLECTIONS.users)
      .find(objectIds.length ? { _id: { $in: objectIds } } : { _id: { $in: [] } })
      .project({ emailNormalized: 1, name: 1 })
      .toArray();
    const emailMap = new Map(users.map((u) => [String(u._id), u.emailNormalized]));
    return jsonSuccess(
      {
        items: result.items.map((row) => ({
          id: String(row._id),
          userId: row.userId,
          email: emailMap.get(row.userId) ?? null,
          status: row.status,
          createdAt: row.createdAt.toISOString(),
          lastActivityAt: row.lastActivityAt.toISOString(),
          expiresAt: row.expiresAt.toISOString(),
          userAgent: row.userAgent ?? null,
          isCurrent: row._id.toString() === actor.staffSessionId,
        })),
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}