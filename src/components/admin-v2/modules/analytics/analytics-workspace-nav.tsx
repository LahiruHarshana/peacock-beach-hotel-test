"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS: { href: string; label: string }[] = [
  { href: "/admin/analytics", label: "Executive" },
  { href: "/admin/analytics/enquiries", label: "Enquiries" },
  { href: "/admin/analytics/restaurant", label: "Restaurant" },
  { href: "/admin/analytics/content", label: "Content" },
  { href: "/admin/analytics/media", label: "Media" },
  { href: "/admin/analytics/website", label: "Website" },
  { href: "/admin/analytics/security", label: "Security" },
  { href: "/admin/reports", label: "Report center" },
  { href: "/admin/seo", label: "SEO" },
];

export function AnalyticsWorkspaceNav({ visibleHrefs }: { visibleHrefs: string[] }) {
  const pathname = usePathname();
  const visible = new Set(visibleHrefs);
  return (
    <nav className="mb-6 flex flex-wrap gap-2" aria-label="Analytics workspace">
      {LINKS.filter((link) => visible.has(link.href)).map((link) => {
        const active = pathname === link.href || (link.href !== "/admin/analytics" && pathname.startsWith(`${link.href}/`));
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm transition-colors",
              active
                ? "border-[var(--admin-accent)] bg-[var(--admin-accent)]/10 text-[var(--admin-text-primary)]"
                : "border-[var(--admin-border)] text-[var(--admin-text-secondary)] hover:border-[var(--admin-accent)]/60",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}