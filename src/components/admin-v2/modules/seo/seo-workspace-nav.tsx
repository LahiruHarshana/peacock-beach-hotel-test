"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/admin/seo", label: "Overview" },
  { href: "/admin/seo/pages", label: "Pages" },
  { href: "/admin/seo/audit", label: "Technical audit" },
  { href: "/admin/seo/search-performance", label: "Search performance" },
];

export function SeoWorkspaceNav() {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex flex-wrap gap-2" aria-label="SEO workspace">
      {LINKS.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-md border px-3 py-1.5 text-sm transition-colors",
              active
                ? "border-[var(--admin-accent)] bg-[var(--admin-accent)]/10"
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