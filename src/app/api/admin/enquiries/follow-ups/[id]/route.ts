import { ObjectId } from "mongodb";
import { DomainError, getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { enquiryFollowUpPatchSchema } from "@/lib/enquiries/validation";
import { updateEnquiryFollowUp } from "@/server/services/enquiry-crm";
import { assertAssignableStaffId } from "@/server/services/enquiry-assignment";

type Params = Promise<{ id: string }>;

export async function PATCH(req: Request, ctx: { params: Params }) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:follow-ups", req);
    const { id } = await ctx.params;
    const parsed = enquiryFollowUpPatchSchema.safeParse(await req.json());
    if (!parsed.success) throw new DomainError("VALIDATION_ERROR", "Invalid follow-up update.", 400);
    if (parsed.data.assignedStaffId) await assertAssignableStaffId(parsed.data.assignedStaffId);

    const row = await (await getDb()).collection(COLLECTIONS.enquiryFollowUps).findOne({ _id: new ObjectId(id) });
    if (!row) throw new DomainError("NOT_FOUND", "Follow-up not found.", 404);

    const patch: Record<string, unknown> = { ...parsed.data };
    delete patch.version;
    if (parsed.data.dueAt) patch.dueAt = new Date(parsed.data.dueAt);

    const saved = await updateEnquiryFollowUp({
      followUpId: id,
      enquiryId: String(row.enquiryId),
      actorId: user.id,
      requestId,
      version: parsed.data.version,
      patch: patch as never,
    });
    return jsonSuccess(
      {
        followUp: {
          id: String(saved._id),
          enquiryId: saved.enquiryId,
          title: saved.title,
          status: saved.status,
          dueAt: saved.dueAt.toISOString(),
          version: saved.version,
        },
      },
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}