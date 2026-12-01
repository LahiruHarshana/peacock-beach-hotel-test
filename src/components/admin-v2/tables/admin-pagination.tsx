"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

export function AdminPagination({
  page,
  pageSize,
  total,
}: {
  page: number;
  pageSize: number;
  total: number;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function hrefFor(target: number) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(target));
    return `${pathname}?${params.toString()}`;
  }

  if (totalPages <= 1) {
    return (
      <p className="text-sm text-[var(--admin-text-secondary)]">
        {total} result{total === 1 ? "" : "s"}
      </p>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-[var(--admin-text-secondary)]">
        Page {page} of {totalPages} · {total} total
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link
            href={hrefFor(page - 1)}
            className="inline-flex h-9 items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm font-medium hover:bg-[var(--admin-surface-muted)]"
          >
            Previous
          </Link>
        ) : (
          <AdminButton variant="secondary" size="sm" disabled>
            Previous
          </AdminButton>
        )}
        {page < totalPages ? (
          <Link
            href={hrefFor(page + 1)}
            className="inline-flex h-9 items-center rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm font-medium hover:bg-[var(--admin-surface-muted)]"
          >
            Next
          </Link>
        ) : (
          <AdminButton variant="secondary" size="sm" disabled>
            Next
          </AdminButton>
        )}
      </div>
    </div>
  );
}