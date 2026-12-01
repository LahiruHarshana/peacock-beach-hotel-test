import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { listFollowUpsAdmin } from "@/server/repositories/enquiry-follow-ups";
import { FOLLOW_UP_STATUSES } from "@/lib/enquiries/types";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:follow-ups");
    const url = new URL(req.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "30");
    const bucket = url.searchParams.get("bucket") ?? "ALL";
    const assigned = url.searchParams.get("assigned") === "ME" ? "ME" : "ALL";
    const statusRaw = url.searchParams.get("status") ?? "ALL";
    const status = FOLLOW_UP_STATUSES.includes(statusRaw as never) ? (statusRaw as (typeof FOLLOW_UP_STATUSES)[number]) : "ALL";
    if (!["TODAY", "UPCOMING", "OVERDUE", "COMPLETED", "ALL"].includes(bucket)) {
      throw new DomainError("VALIDATION_ERROR", "Invalid bucket.", 400);
    }
    const result = await listFollowUpsAdmin({
      page,
      pageSize,
      bucket: bucket as never,
      assigned,
      actorId: user.id,
      status,
      q: url.searchParams.get("q") ?? undefined,
      from: url.searchParams.get("from") ?? undefined,
      to: url.searchParams.get("to") ?? undefined,
    });
    return jsonSuccess(
      {
        ...result,
        items: result.items.map((f) => ({
          id: String(f._id),
          enquiryId: f.enquiryId,
          title: f.title,
          description: f.description,
          dueAt: f.dueAt.toISOString(),
          status: f.status,
          assignedStaffId: f.assignedStaffId,
          version: f.version,
        })),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}