import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { completeResetSchema } from "@/lib/validation/staff";
import { completePasswordResetWithToken } from "@/server/services/staff-admin";
import { consumeRateLimit } from "@/server/services/rate-limit";

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    await consumeRateLimit(`pwd-reset:${requestId.slice(0, 8)}`, 10, 15 * 60_000);
    const parsed = completeResetSchema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Check reset fields.", requestId, 422);
    await completePasswordResetWithToken(parsed.data);
    return jsonSuccess({ completed: true }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}