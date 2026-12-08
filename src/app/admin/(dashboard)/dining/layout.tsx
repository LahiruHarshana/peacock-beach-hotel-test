import Link from "next/link";
import type { ReactNode } from "react";

const tabs = [
  { href: "/admin/dining", label: "Overview" },
  { href: "/admin/dining/reservations", label: "Reservations" },
  { href: "/admin/dining/tables", label: "Tables" },
  { href: "/admin/dining/floor-plan", label: "Floor plan" },
  { href: "/admin/dining/walk-ins", label: "Walk-ins" },
  { href: "/admin/dining/waitlist", label: "Waiting list" },
  { href: "/admin/dining/orders", label: "Orders" },
  { href: "/admin/dining/kitchen", label: "Kitchen" },
  { href: "/admin/dining/menu", label: "Menu" },
  { href: "/admin/dining/reports", label: "Reports" },
] as const;

export default function DiningLayout({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2 border-b border-[var(--admin-border)] pb-3" aria-label="Restaurant">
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