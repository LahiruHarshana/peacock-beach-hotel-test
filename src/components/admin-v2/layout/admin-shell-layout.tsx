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
  const sidebarOffset = collapsed ? "var(--admin-sidebar-collapsed)" : "var(--admin-sidebar-width)";
  return (
    <div
      className="min-h-svh"
      style={{ ["--admin-sidebar-current" as string]: sidebarOffset } as React.CSSProperties}
    >
      <AdminSidebar groups={groups} userEmail={userEmail} userName={userName} />
      <div
        className={cn(
          "flex min-h-svh min-w-0 flex-col transition-[margin-left] duration-200 motion-reduce:transition-none",
          "lg:ml-[var(--admin-sidebar-current)]",
        )}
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