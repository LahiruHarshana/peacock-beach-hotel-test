"use client";

import { AdminButton } from "@/components/admin-v2/ui/admin-button";

export function AdminBulkActionBar({
  selectedCount,
  children,
  onClear,
}: {
  selectedCount: number;
  children: React.ReactNode;
  onClear: () => void;
}) {
  if (selectedCount === 0) return null;
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--admin-primary)]/10 px-4 py-2 text-sm">
      <span className="font-medium text-[var(--admin-text-primary)]">{selectedCount} selected</span>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <AdminButton type="button" variant="ghost" size="sm" onClick={onClear}>
          Clear
        </AdminButton>
      </div>
    </div>
  );
}