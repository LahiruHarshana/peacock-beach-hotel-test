"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";

type SecurityPayload = {
  profile: { name: string; email: string; role: string; departmentName: string | null };
  effectivePermissions: string[];
  currentSessionId: string | null;
  mfaStatus: string;
};

export function AccountSecurityWorkspace() {
  const [data, setData] = useState<SecurityPayload | null>(null);
  const [passwords, setPasswords] = useState({ current: "", next: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [mfaUri, setMfaUri] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [mfaPassword, setMfaPassword] = useState("");
  const [mfaOtp, setMfaOtp] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/account/security");
    const json = await res.json();
    if (json.ok) setData(json.data as SecurityPayload);
    setLoading(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void load();
  }, [load]);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await fetch("/api/admin/account/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: passwords.current, newPassword: passwords.next }),
    });
    const json = await res.json();
    if (json.ok) {
      setMessage("Password changed. Sign in again on this device.");
      setPasswords({ current: "", next: "" });
    } else setMessage(json.error?.message ?? "Password change failed.");
  }

  if (loading || !data) return <p className="text-sm text-[var(--admin-text-secondary)]">Loading account security…</p>;

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-[var(--admin-border)] p-4 text-sm">
        <h2 className="font-semibold">{data.profile.name}</h2>
        <p className="text-[var(--admin-text-secondary)]">{data.profile.email}</p>
        <p className="mt-2">
          Role: <span className="font-mono">{data.profile.role}</span>
        </p>
        {data.profile.departmentName ? <p>Department: {data.profile.departmentName}</p> : null}
        <p className="mt-2 text-xs text-[var(--admin-text-secondary)]">MFA: {data.mfaStatus}</p>
      </section>
      {data.mfaStatus !== "ENABLED" ? (
        <section className="max-w-md space-y-3 rounded-lg border border-[var(--admin-border)] p-4">
          <h3 className="font-semibold">Multi-factor authentication</h3>
          <AdminInput type="password" placeholder="Current password" value={mfaPassword} onChange={(e) => setMfaPassword(e.target.value)} />
          <AdminLoadingButton
            type="button"
            onClick={async () => {
              const res = await fetch("/api/admin/account/mfa/enroll", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ currentPassword: mfaPassword }),
              });
              const json = await res.json();
              if (json.ok) setMfaUri(json.data.otpauthUri as string);
              else setMessage(json.error?.message ?? "MFA enrollment failed.");
            }}
          >
            Start MFA enrollment
          </AdminLoadingButton>
          {mfaUri ? (
            <div className="space-y-2 text-xs">
              <p className="break-all font-mono">{mfaUri}</p>
              <AdminInput placeholder="6-digit code" value={mfaOtp} onChange={(e) => setMfaOtp(e.target.value)} />
              <AdminLoadingButton
                type="button"
                onClick={async () => {
                  const res = await fetch("/api/admin/account/mfa/confirm", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ otp: mfaOtp, currentPassword: mfaPassword }),
                  });
                  const json = await res.json();
                  if (json.ok) {
                    setRecoveryCodes(json.data.recoveryCodes as string[]);
                    await load();
                  } else setMessage(json.error?.message ?? "Verification failed.");
                }}
              >
                Confirm MFA
              </AdminLoadingButton>
            </div>
          ) : null}
          {recoveryCodes ? (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs">
              Save recovery codes now: {recoveryCodes.join(", ")}
            </p>
          ) : null}
        </section>
      ) : (
        <section className="max-w-md space-y-3 rounded-lg border border-[var(--admin-border)] p-4">
          <h3 className="font-semibold">Regenerate recovery codes</h3>
          <p className="text-xs text-[var(--admin-text-secondary)]">Requires current password and authenticator code. Previous codes are invalidated immediately.</p>
          <AdminInput type="password" placeholder="Current password" value={mfaPassword} onChange={(e) => setMfaPassword(e.target.value)} />
          <AdminInput placeholder="6-digit code" value={mfaOtp} onChange={(e) => setMfaOtp(e.target.value)} />
          <AdminLoadingButton
            type="button"
            onClick={async () => {
              const res = await fetch("/api/admin/account/mfa/recovery/regenerate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ currentPassword: mfaPassword, otp: mfaOtp }),
              });
              const json = await res.json();
              if (json.ok) {
                setRecoveryCodes(json.data.recoveryCodes as string[]);
                setMessage("New recovery codes issued. Store them securely.");
              } else setMessage(json.error?.message ?? "Recovery code regeneration failed.");
            }}
          >
            Regenerate recovery codes
          </AdminLoadingButton>
          {recoveryCodes ? (
            <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs">
              Save recovery codes now: {recoveryCodes.join(", ")}
            </p>
          ) : null}
        </section>
      )}
      <form onSubmit={(e) => void changePassword(e)} className="max-w-md space-y-3 rounded-lg border border-[var(--admin-border)] p-4">
        <h3 className="font-semibold">Change password</h3>
        <AdminInput
          type="password"
          placeholder="Current password"
          value={passwords.current}
          onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
        />
        <AdminInput
          type="password"
          placeholder="New password (min 10)"
          value={passwords.next}
          onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
        />
        <AdminLoadingButton type="submit">Update password</AdminLoadingButton>
        {message ? <p className="text-sm">{message}</p> : null}
      </form>
    </div>
  );
}