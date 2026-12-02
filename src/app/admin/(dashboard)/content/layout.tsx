import Link from "next/link";
import type { ReactNode } from "react";

const tabs = [
  { href: "/admin/content", label: "Studio" },
  { href: "/admin/content/drafts", label: "Drafts" },
  { href: "/admin/content/publishing", label: "Publishing" },
  { href: "/admin/content/translations", label: "Translations" },
  { href: "/admin/content/revisions", label: "Revisions" },
] as const;

export default function ContentLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2 border-b border-[var(--admin-border)] pb-3">
        {tabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-muted)] hover:text-[var(--admin-text)]"
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}