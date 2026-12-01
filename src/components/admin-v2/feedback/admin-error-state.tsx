"use client";

import { AlertTriangle } from "lucide-react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

export function AdminErrorState({
  title = "Something went wrong",
  description,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--admin-error)]/40 bg-red-500/5 px-6 py-12 text-center"
      role="alert"
    >
      <AlertTriangle className="h-8 w-8 text-[var(--admin-error)]" aria-hidden />
      <p className="mt-3 text-sm font-medium text-[var(--admin-text-primary)]">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-[var(--admin-text-secondary)]">{description}</p> : null}
      {onRetry ? (
        <AdminButton type="button" variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </AdminButton>
      ) : null}
    </div>
  );
}