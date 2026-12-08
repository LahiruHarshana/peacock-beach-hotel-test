import { getRequestId, jsonError, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { getAdminSessionUser } from "@/lib/auth/session";
import { AuthError } from "@/lib/auth/errors";
import { z } from "zod";
import { regenerateMfaRecoveryCodes } from "@/server/services/staff-mfa";
import { requireStaffStepUp } from "@/lib/staff/require-step-up";

const schema = z.object({
  currentPassword: z.string().min(8).max(128),
  otp: z.string().min(6).max(32),
});

export async function POST(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await getAdminSessionUser();
    if (!user) throw new AuthError("UNAUTHORIZED", "Authentication required.");
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) return jsonError("VALIDATION_ERROR", "Password and authenticator code required.", requestId, 422);
    await requireStaffStepUp(user, "account.mfa.recovery.regenerate", {
      confirmPassword: parsed.data.currentPassword,
      confirmOtp: parsed.data.otp,
    });
    const data = await regenerateMfaRecoveryCodes({
      userId: user.id,
      currentPassword: parsed.data.currentPassword,
      otp: parsed.data.otp,
    });
    return jsonSuccess(data, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}