"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/admin/media/overview", label: "Overview" },
  { href: "/admin/media", label: "Library", exact: true },
  { href: "/admin/media/website-assets", label: "Website originals" },
  { href: "/admin/media/collections", label: "Collections" },
  { href: "/admin/media/usage", label: "Usage" },
  { href: "/admin/media/duplicates", label: "Duplicates" },
  { href: "/admin/media/health", label: "Health" },
  { href: "/admin/media/archive", label: "Archive" },
  { href: "/admin/media/reports", label: "Reports" },
] as const;

export function MediaWorkspaceNav() {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex flex-wrap gap-2 border-b border-[var(--admin-border)] pb-3" aria-label="Media workspace">
      {tabs.map((tab) => {
        const active =
          tab.href === "/admin/media"
            ? pathname === "/admin/media"
            : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              active
                ? "bg-[var(--admin-primary)] text-white"
                : "text-[var(--admin-text-secondary)] ring-1 ring-[var(--admin-border)]"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}