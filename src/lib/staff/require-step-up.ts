import "server-only";
import type { AdminSessionUser } from "@/lib/auth/session";
import { verifyStepUpCredentials } from "@/lib/staff/step-up";

export async function requireStaffStepUp(
  actor: AdminSessionUser,
  scope: string,
  input: { confirmPassword: string; confirmOtp?: string },
): Promise<void> {
  await verifyStepUpCredentials({
    userId: actor.id,
    email: actor.email,
    confirmPassword: input.confirmPassword,
    confirmOtp: input.confirmOtp,
    scope,
  });
}