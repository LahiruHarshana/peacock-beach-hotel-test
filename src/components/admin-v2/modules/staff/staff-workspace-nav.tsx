"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/admin/staff/overview", label: "Overview" },
  { href: "/admin/staff", label: "Directory", exact: true },
  { href: "/admin/staff/departments", label: "Departments" },
  { href: "/admin/staff/roles", label: "Roles" },
  { href: "/admin/staff/security", label: "Security" },
  { href: "/admin/staff/sessions", label: "Sessions" },
] as const;

export function StaffWorkspaceNav() {
  const pathname = usePathname();
  return (
    <nav className="mb-6 flex flex-wrap gap-2 border-b border-[var(--admin-border)] pb-3" aria-label="Staff workspace">
      {tabs.map((tab) => {
        const active =
          "exact" in tab && tab.exact
            ? pathname === tab.href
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