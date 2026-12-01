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

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const result = await signIn("credentials", {
      email: String(form.get("email")),
      password: String(form.get("password")),
      redirect: false,
    });
    setLoading(false);
    if (result?.error) {
      if (result.code === "rate_limited") {
        setError("Too many sign-in attempts. Wait 15 minutes and try again.");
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

  const inputClass =
    "h-11 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text-primary)] outline-none placeholder:text-[var(--admin-text-secondary)] focus:border-[var(--admin-primary)]";

  return (
    <AdminCard>
      <AdminCardBody>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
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
          {error ? (
            <p className="text-sm text-[var(--admin-error)]" role="alert">
              {error}
            </p>
          ) : null}
          <AdminButton type="submit" disabled={loading} className="w-full">
            {loading ? "Signing in…" : "Sign in"}
          </AdminButton>
          <p className="text-xs leading-5 text-[var(--admin-text-secondary)]">
            Staff accounts are invite-only. No public registration.
          </p>
        </form>
      </AdminCardBody>
    </AdminCard>
  );
}