"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [mfaStep, setMfaStep] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");

  async function submitSignIn(extra?: { otp?: string; recoveryCode?: string }) {
    setLoading(true);
    setError(null);
    const result = await signIn("credentials", {
      email,
      password,
      otp: extra?.otp ?? (mfaStep ? otp : undefined),
      recoveryCode: extra?.recoveryCode ?? (recoveryCode || undefined),
      redirect: false,
    });
    setLoading(false);
    if (!result?.ok && result?.code === "mfa_required") {
      setMfaStep(true);
      setError(null);
      return;
    }
    if (result?.error) {
      if (result.code === "rate_limited") {
        setError("Too many sign-in attempts. Wait 15 minutes and try again.");
      } else if (mfaStep) {
        setError("Authenticator code invalid. Try again or use a recovery code.");
      } else if (result.error === "CredentialsSignin" && result.code !== "unavailable") {
        setError("Invalid email or password.");
      } else {
        setError("Sign-in is unavailable right now. Try again in a moment.");
      }
      return;
    }
    const callback = searchParams.get("callbackUrl") ?? "/admin";
    router.push(callback);
    router.refresh();
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setEmail(String(form.get("email") ?? email));
    setPassword(String(form.get("password") ?? password));
    await submitSignIn();
  }

  const inputClass =
    "h-11 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text-primary)] outline-none placeholder:text-[var(--admin-text-secondary)] focus:border-[var(--admin-primary)]";

  return (
    <AdminCard>
      <AdminCardBody>
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4" noValidate>
          {!mfaStep ? (
            <>
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-[var(--admin-text-primary)]">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  className={inputClass}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-[var(--admin-text-primary)]">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    className={inputClass}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-muted)]"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-[var(--admin-text-secondary)]">
                Enter the 6-digit code from your authenticator app, or a recovery code.
              </p>
              <div>
                <label htmlFor="otp" className="mb-1.5 block text-sm font-medium">
                  Authenticator code
                </label>
                <input id="otp" name="otp" inputMode="numeric" className={inputClass} value={otp} onChange={(e) => setOtp(e.target.value)} />
              </div>
              <div>
                <label htmlFor="recoveryCode" className="mb-1.5 block text-sm font-medium">
                  Recovery code (optional)
                </label>
                <input id="recoveryCode" name="recoveryCode" className={inputClass} value={recoveryCode} onChange={(e) => setRecoveryCode(e.target.value)} />
              </div>
            </>
          )}
          {error ? (
            <p className="text-sm text-[var(--admin-error)]" role="alert">
              {error}
            </p>
          ) : null}
          <AdminButton type="submit" disabled={loading} className="w-full">
            {loading ? "Signing in…" : mfaStep ? "Verify and sign in" : "Sign in"}
          </AdminButton>
          <p className="text-xs leading-5 text-[var(--admin-text-secondary)]">
            Staff accounts are invite-only. No public registration.
          </p>
        </form>
      </AdminCardBody>
    </AdminCard>
  );
}