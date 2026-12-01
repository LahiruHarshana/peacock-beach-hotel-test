"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { breadcrumbsForPath } from "@/lib/admin/navigation";

export function AdminBreadcrumbs() {
  const pathname = usePathname();
  const crumbs = breadcrumbsForPath(pathname);

  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-sm text-[var(--admin-text-secondary)] md:flex">
      {crumbs.map((crumb, index) => (
        <span key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1">
          {index > 0 ? <ChevronRight className="h-4 w-4 shrink-0 opacity-50" aria-hidden /> : null}
          {crumb.href ? (
            <Link href={crumb.href} className="truncate hover:text-[var(--admin-text-primary)]">
              {crumb.label}
            </Link>
          ) : (
            <span className="truncate font-medium text-[var(--admin-text-primary)]" aria-current="page">
              {crumb.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}