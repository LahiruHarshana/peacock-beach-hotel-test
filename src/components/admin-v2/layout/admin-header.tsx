"use client";

import Link from "next/link";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ExternalLink, Menu, Moon, Sun, UserCircle } from "lucide-react";
import type { AdminNavItem } from "@/lib/admin/navigation";
import { useAdminShell } from "@/components/admin-v2/providers/admin-shell-provider";
import { useAdminTheme } from "@/components/admin-v2/providers/admin-theme-provider";
import { AdminBreadcrumbs } from "@/components/admin-v2/layout/admin-breadcrumbs";
import { AdminCommandMenu } from "@/components/admin-v2/layout/admin-command-menu";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminSignOutButton } from "@/components/admin/admin-sign-out-button";
import { AdminNotificationBell } from "@/components/admin-v2/layout/admin-notification-bell";

export function AdminHeader({
  navItems,
  userEmail,
  userName,
  userRole,
}: {
  navItems: AdminNavItem[];
  userEmail: string;
  userName: string;
  userRole: string;
}) {
  const { setMobileOpen } = useAdminShell();
  const { theme, toggleTheme } = useAdminTheme();

  return (
    <header className="sticky top-0 z-30 flex h-[var(--admin-header-height)] items-center gap-3 border-b border-[var(--admin-border)] bg-[var(--admin-surface)]/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-[var(--admin-surface)]/80">
      <AdminButton
        type="button"
        variant="ghost"
        size="sm"
        className="lg:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation menu"
      >
        <Menu className="h-5 w-5" />
      </AdminButton>
      <AdminBreadcrumbs />
      <div className="ml-auto flex items-center gap-2">
        <AdminCommandMenu items={navItems} />
        <AdminNotificationBell />
        <AdminButton
          type="button"
          variant="ghost"
          size="sm"
          onClick={toggleTheme}
          aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          className="hidden sm:inline-flex"
        >
          {theme === "light" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
        </AdminButton>
        <Link
          href="/en"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden h-9 items-center gap-2 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm font-medium text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-muted)] md:inline-flex"
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          Website
        </Link>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <AdminButton type="button" variant="ghost" size="sm" aria-label="Account menu">
              <UserCircle className="h-5 w-5" aria-hidden />
              <span className="hidden sm:inline">{userName}</span>
            </AdminButton>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              className="z-50 min-w-56 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2 shadow-[var(--admin-shadow-md)]"
              align="end"
            >
              <div className="px-2 py-2 text-sm">
                <p className="font-medium text-[var(--admin-text-primary)]">{userName}</p>
                <p className="truncate text-xs text-[var(--admin-text-secondary)]">{userEmail}</p>
                <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">Role: {userRole}</p>
              </div>
              <DropdownMenu.Separator className="my-1 h-px bg-[var(--admin-border)]" />
              <DropdownMenu.Item asChild>
                <Link
                  href="/en"
                  target="_blank"
                  className="block cursor-pointer rounded-md px-2 py-2 text-sm outline-none hover:bg-[var(--admin-surface-muted)]"
                >
                  View live website
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Item asChild>
                <div className="px-2 py-1">
                  <AdminSignOutButton tone="surface" />
                </div>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}