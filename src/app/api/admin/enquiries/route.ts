import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { canViewEnquiryPii } from "@/lib/enquiries/permissions";
import { enquiryListQuerySchema } from "@/lib/enquiries/validation";
import { toListRow } from "@/lib/enquiries/dto";
import { enquiryCrmSummary, listRoomEnquiriesForAdmin } from "@/server/repositories/room-enquiries";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:read");
    const url = new URL(req.url);
    const parsed = enquiryListQuerySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
    if (!parsed.success) {
      return mapThrownError(new DomainError("VALIDATION_ERROR", "Invalid query parameters.", 400), requestId);
    }
    const includePii = canViewEnquiryPii(user.role);
    const q = parsed.data.q;
    const result = await listRoomEnquiriesForAdmin({
      ...parsed.data,
      status: parsed.data.status as never,
      priority: parsed.data.priority as never,
      channel: parsed.data.channel as never,
      assigned: parsed.data.assigned,
      followUp: parsed.data.followUp,
      actorId: parsed.data.assigned === "ME" ? user.id : undefined,
      searchPii: includePii && Boolean(q),
    });
  const summary = url.searchParams.get("summary") === "1" ? await enquiryCrmSummary() : undefined;
    return jsonSuccess(
      {
        ...result,
        items: result.items.map((doc) => toListRow(doc, includePii)),
        summary,
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}