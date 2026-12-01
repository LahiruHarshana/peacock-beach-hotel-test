import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { listEnquiryActivities } from "@/server/repositories/enquiry-activities";

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("enquiries:read");
    const { id } = await ctx.params;
    const items = await listEnquiryActivities(id);
    return jsonSuccess(
      {
        items: items.map((a) => ({
          id: String(a._id),
          actorId: a.actorId,
          action: a.action,
          previousStatus: a.previousStatus,
          newStatus: a.newStatus,
          metadata: a.metadata,
          createdAt: a.createdAt.toISOString(),
        })),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}