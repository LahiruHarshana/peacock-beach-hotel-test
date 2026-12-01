"use client";

import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";

export default function AdminDashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="mx-auto w-full max-w-7xl px-0 py-8">
      <AdminCard>
        <AdminCardBody>
          <h1 className="text-xl font-semibold text-[var(--admin-text-primary)]">The admin desk is unavailable</h1>
          <p className="mt-2 text-sm text-[var(--admin-text-secondary)]">The page could not be loaded. Try again in a moment.</p>
          <AdminButton type="button" className="mt-4" onClick={() => reset()}>
            Try again
          </AdminButton>
        </AdminCardBody>
      </AdminCard>
    </section>
  );
}