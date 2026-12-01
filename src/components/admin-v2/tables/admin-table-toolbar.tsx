"use client";

export function AdminTableToolbar({
  children,
  resultCount,
}: {
  children?: React.ReactNode;
  resultCount?: { from: number; to: number; total: number };
}) {
  return (
    <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      {resultCount ? (
        <p className="text-sm text-[var(--admin-text-secondary)]">
          Showing {resultCount.from}–{resultCount.to} of {resultCount.total}
        </p>
      ) : null}
    </div>
  );
}