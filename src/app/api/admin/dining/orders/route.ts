import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireDiningPermission } from "@/lib/auth/dining-permissions";
import { staffCreateOrderSchema } from "@/lib/validation/dining";
import { createStaffOrder } from "@/server/services/dining-operations";
import { listOrdersQuery, type OrderStatus } from "@/server/repositories/dining";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireDiningPermission("dining:orders:read", req);
    const url = new URL(req.url);
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "30");
    const q = url.searchParams.get("q") ?? undefined;
    const status = url.searchParams.get("status") as OrderStatus | "ALL" | null;
    return jsonSuccess(
      await listOrdersQuery({
        page,
        pageSize,
        q,
        status: status && status !== "ALL" ? status : undefined,
      }),
      requestId,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireDiningPermission("dining:orders:write", req);
    const parsed = staffCreateOrderSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check order details.", requestId, 422);
    const saved = await createStaffOrder({
      ...parsed.data,
      actorId: user.id,
      requestId,
    });
    return jsonSuccess(
      {
        id: String(saved._id),
        code: saved.code,
        status: saved.status,
        version: saved.version,
        total: saved.total,
        currency: saved.currency,
        tableId: saved.tableId,
        tableSessionId: saved.tableSessionId,
      },
      requestId,
      201,
    );
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}