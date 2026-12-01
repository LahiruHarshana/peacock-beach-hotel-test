"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type AdminShellContextValue = {
  collapsed: boolean;
  setCollapsed: (value: boolean) => void;
  toggleCollapsed: () => void;
  mobileOpen: boolean;
  setMobileOpen: (value: boolean) => void;
};

const SIDEBAR_KEY = "peacock-admin-sidebar-collapsed";

const AdminShellContext = createContext<AdminShellContextValue | null>(null);

function readSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(SIDEBAR_KEY) === "1";
}

export function AdminShellProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsedState] = useState(readSidebarCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    window.localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  const setCollapsed = useCallback((value: boolean) => setCollapsedState(value), []);
  const toggleCollapsed = useCallback(() => setCollapsedState((v) => !v), []);

  const value = useMemo(
    () => ({ collapsed, setCollapsed, toggleCollapsed, mobileOpen, setMobileOpen }),
    [collapsed, mobileOpen, setCollapsed, toggleCollapsed],
  );

  return <AdminShellContext.Provider value={value}>{children}</AdminShellContext.Provider>;
}

export function useAdminShell() {
  const ctx = useContext(AdminShellContext);
  if (!ctx) throw new Error("useAdminShell must be used within AdminShellProvider");
  return ctx;
}