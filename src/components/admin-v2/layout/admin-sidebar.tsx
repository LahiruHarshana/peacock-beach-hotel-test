"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, Moon, PanelLeftClose, PanelLeftOpen, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AdminNavGroup } from "@/lib/admin/navigation";
import { useAdminShell } from "@/components/admin-v2/providers/admin-shell-provider";
import { useAdminTheme } from "@/components/admin-v2/providers/admin-theme-provider";
import { AdminSignOutButton } from "@/components/admin/admin-sign-out-button";
import { AdminNavIcon } from "@/components/admin-v2/navigation/admin-nav-icon";

export function AdminSidebar({
  groups,
  userEmail,
  userName,
}: {
  groups: AdminNavGroup[];
  userEmail: string;
  userName: string;
}) {
  const pathname = usePathname();
  const { collapsed, toggleCollapsed, mobileOpen, setMobileOpen } = useAdminShell();
  const { theme, setTheme } = useAdminTheme();

  const sidebar = (
    <aside
      className={cn(
        "admin-scrollbar-thin flex h-full flex-col bg-[var(--admin-sidebar)] text-white transition-[width] duration-200 motion-reduce:transition-none",
        collapsed ? "w-[var(--admin-sidebar-collapsed)]" : "w-[var(--admin-sidebar-width)]",
      )}
    >
      <div className={cn("flex items-center gap-3 border-b border-white/10 px-4 py-4", collapsed && "justify-center px-2")}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--admin-accent)] text-sm font-semibold text-[var(--admin-sidebar)]">
          P
        </span>
        {!collapsed ? (
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">Peacock Beach</p>
            <p className="text-xs text-white/70">Staff portal</p>
          </div>
        ) : null}
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-2 py-4" aria-label="Admin navigation">
        {groups.map((group) => (
          <div key={group.id}>
            {!collapsed ? (
              <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-white/50">{group.label}</p>
            ) : null}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active =
                  pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`)) || pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                        active
                          ? "bg-[var(--admin-sidebar-active)] text-white"
                          : "text-white/80 hover:bg-[var(--admin-sidebar-hover)] hover:text-white",
                        collapsed && "justify-center px-2",
                      )}
                    >
                      <AdminNavIcon name={item.icon} className="h-5 w-5 shrink-0" />
                      {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className={cn("space-y-2 border-t border-white/10 p-3", collapsed && "px-2")}>
        <a
          href="/en"
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/80 hover:bg-[var(--admin-sidebar-hover)]",
            collapsed && "justify-center px-2",
          )}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          {!collapsed ? <span>View live website</span> : null}
        </a>
        <div className={cn("flex items-center gap-2", collapsed ? "justify-center" : "px-1")}>
          <button
            type="button"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:bg-[var(--admin-sidebar-hover)]"
            aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          {!collapsed ? (
            <span className="min-w-0 flex-1 truncate text-xs text-white/70" title={userEmail}>
              {userName}
            </span>
          ) : null}
        </div>
        <div className={cn(collapsed && "flex justify-center")}>
          <AdminSignOutButton />
        </div>
        <button
          type="button"
          onClick={toggleCollapsed}
          className={cn(
            "hidden w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-white/70 hover:bg-[var(--admin-sidebar-hover)] lg:flex",
            collapsed && "justify-center px-2",
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          {!collapsed ? <span>Collapse sidebar</span> : null}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="pointer-events-none hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block lg:h-svh lg:overflow-hidden">
        <div className="pointer-events-auto h-full">{sidebar}</div>
      </div>
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <button type="button" className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />
          <div className="relative z-10 h-full w-[min(18rem,85vw)] shadow-xl">{sidebar}</div>
        </div>
      ) : null}
    </>
  );
}