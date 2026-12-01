"use client";

import type { AdminNavGroup } from "@/lib/admin/navigation";
import type { AdminNavItem } from "@/lib/admin/navigation";
import { AdminShellProvider } from "@/components/admin-v2/providers/admin-shell-provider";
import { AdminSidebar } from "@/components/admin-v2/layout/admin-sidebar";
import { AdminHeader } from "@/components/admin-v2/layout/admin-header";
import { useAdminShell } from "@/components/admin-v2/providers/admin-shell-provider";
import { cn } from "@/lib/utils";

function AdminShellFrame({
  groups,
  navItems,
  userEmail,
  userName,
  userRole,
  children,
}: {
  groups: AdminNavGroup[];
  navItems: AdminNavItem[];
  userEmail: string;
  userName: string;
  userRole: string;
  children: React.ReactNode;
}) {
  const { collapsed } = useAdminShell();
  return (
    <div className="flex min-h-screen">
      <AdminSidebar groups={groups} userEmail={userEmail} userName={userName} />
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-1 flex-col transition-[margin] duration-200 motion-reduce:transition-none",
        )}
        style={
          {
            ["--admin-sidebar-current" as string]: collapsed
              ? "var(--admin-sidebar-collapsed)"
              : "var(--admin-sidebar-width)",
          } as React.CSSProperties
        }
      >
        <AdminHeader navItems={navItems} userEmail={userEmail} userName={userName} userRole={userRole} />
        <main className="flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

export function AdminShellLayout(props: {
  groups: AdminNavGroup[];
  navItems: AdminNavItem[];
  userEmail: string;
  userName: string;
  userRole: string;
  children: React.ReactNode;
}) {
  return (
    <AdminShellProvider>
      <AdminShellFrame {...props} />
    </AdminShellProvider>
  );
}