import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { listReviewsForAdmin } from "@/server/repositories/reviews";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("reviews:read");
    const url = new URL(req.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "20");
    const q = url.searchParams.get("q") ?? undefined;
    const status = url.searchParams.get("status") as "PENDING" | "APPROVED" | "REJECTED" | "ALL" | null;
    const data = await listReviewsForAdmin({
      page,
      pageSize,
      q,
      status: status ?? "PENDING",
    });
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}
