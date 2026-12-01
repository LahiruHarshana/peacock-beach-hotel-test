import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { enquiryFollowUpSchema } from "@/lib/enquiries/validation";
import { listEnquiryFollowUpsForEnquiry, createFollowUpForEnquiry } from "@/server/services/enquiry-crm";
import { assertAssignableStaffId } from "@/server/services/enquiry-assignment";

type Params = Promise<{ id: string }>;

export async function GET(_req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    await requireAdminPermission("enquiries:follow-ups");
    const { id } = await ctx.params;
    const items = await listEnquiryFollowUpsForEnquiry(id);
    return jsonSuccess(
      {
        items: items.map((f) => ({
          id: String(f._id),
          title: f.title,
          description: f.description,
          dueAt: f.dueAt.toISOString(),
          status: f.status,
          assignedStaffId: f.assignedStaffId,
          version: f.version,
          completedAt: f.completedAt?.toISOString() ?? null,
        })),
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:follow-ups", req);
    const { id } = await ctx.params;
    const parsed = enquiryFollowUpSchema.safeParse(await req.json());
    if (!parsed.success) throw new DomainError("VALIDATION_ERROR", "Invalid follow-up.", 400);
    const staffId = parsed.data.assignedStaffId ?? user.id;
    await assertAssignableStaffId(staffId);
    const followUp = await createFollowUpForEnquiry({
      enquiryId: id,
      actorId: user.id,
      requestId,
      assignedStaffId: staffId,
      title: parsed.data.title,
      description: parsed.data.description ?? "",
      dueAt: new Date(parsed.data.dueAt),
    });
    return jsonSuccess(
      {
        followUp: {
          id: String(followUp._id),
          title: followUp.title,
          dueAt: followUp.dueAt.toISOString(),
          status: followUp.status,
          version: followUp.version,
        },
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}