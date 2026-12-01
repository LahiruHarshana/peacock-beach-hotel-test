import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { canViewEnquiryPii } from "@/lib/enquiries/permissions";
import { toListRow } from "@/lib/enquiries/dto";
import { enquiryListQuerySchema } from "@/lib/enquiries/validation";
import { enquiryPipelineCounts, listRoomEnquiriesForAdmin, type EnquiryListQuery } from "@/server/repositories/room-enquiries";
import { ENQUIRY_STATUSES, type EnquiryStatus } from "@/lib/enquiries/types";

const DEFAULT_LIMIT = 15;
const MAX_LIMIT = 30;

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:read");
    const includePii = canViewEnquiryPii(user.role);
    const url = new URL(req.url);
    const statusParam = url.searchParams.get("status");
    const page = Math.max(Number(url.searchParams.get("page") ?? "1"), 1);
    const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? DEFAULT_LIMIT), 1), MAX_LIMIT);

    const sharedFilters = enquiryListQuerySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
    const baseQuery: Partial<EnquiryListQuery> = sharedFilters.success
      ? {
          q: sharedFilters.data.q,
          priority: sharedFilters.data.priority as EnquiryListQuery["priority"],
          channel: sharedFilters.data.channel as EnquiryListQuery["channel"],
          roomSlug: sharedFilters.data.roomSlug,
          assignedStaffId: sharedFilters.data.assignedStaffId,
          assigned: sharedFilters.data.assigned,
          followUp: sharedFilters.data.followUp,
          from: sharedFilters.data.from,
          to: sharedFilters.data.to,
          actorId: sharedFilters.data.assigned === "ME" ? user.id : undefined,
          searchPii: includePii && Boolean(sharedFilters.data.q),
        }
      : {};

    if (statusParam) {
      if (!ENQUIRY_STATUSES.includes(statusParam as EnquiryStatus)) {
        throw new DomainError("VALIDATION_ERROR", "Invalid pipeline status.", 400);
      }
      const slice = await listRoomEnquiriesForAdmin({
        ...baseQuery,
        page,
        pageSize: limit,
        status: statusParam as EnquiryStatus,
        sort: "updatedAt",
        dir: "desc",
      });
      return jsonSuccess(
        {
          status: statusParam,
          total: slice.total,
          loaded: slice.items.length,
          page,
          pageSize: limit,
          hasMore: slice.total > page * limit,
          items: slice.items.map((doc) => toListRow(doc, includePii)),
        },
        requestId,
      );
    }

    const counts = await enquiryPipelineCounts();
    const pipelineStatuses = ENQUIRY_STATUSES.filter((s) => !["LOST", "CANCELLED", "SPAM"].includes(s));
    const columns = await Promise.all(
      pipelineStatuses.map(async (status) => {
        const slice = await listRoomEnquiriesForAdmin({
          ...baseQuery,
          page: 1,
          pageSize: limit,
          status,
          sort: "updatedAt",
          dir: "desc",
        });
        return {
          status,
          total: slice.total,
          loaded: slice.items.length,
          page: 1,
          pageSize: limit,
          hasMore: slice.total > slice.items.length,
          items: slice.items.map((doc) => toListRow(doc, includePii)),
        };
      }),
    );
    return jsonSuccess({ counts, columns, defaultPageSize: limit }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}