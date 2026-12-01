"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { AdminNavItem } from "@/lib/admin/navigation";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminNavIcon } from "@/components/admin-v2/navigation/admin-nav-icon";

export function AdminCommandMenu({ items }: { items: AdminNavItem[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q) ||
        item.keywords?.some((k) => k.toLowerCase().includes(q)),
    );
  }, [items, query]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <AdminButton
        type="button"
        variant="secondary"
        className="hidden w-full max-w-xs justify-start gap-2 text-[var(--admin-text-secondary)] sm:flex"
        onClick={() => setOpen(true)}
        aria-label="Open navigation search"
      >
        <Search className="h-4 w-4" aria-hidden />
        <span className="flex-1 text-left text-sm">Search navigation…</span>
        <kbd className="rounded border border-[var(--admin-border)] px-1.5 text-[10px]">⌘K</kbd>
      </AdminButton>
      <AdminButton
        type="button"
        variant="ghost"
        size="sm"
        className="sm:hidden"
        onClick={() => setOpen(true)}
        aria-label="Open navigation search"
      >
        <Search className="h-5 w-5" />
      </AdminButton>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          className="fixed left-1/2 top-[12%] z-50 w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4 shadow-[var(--admin-shadow-md)]"
          aria-label="Navigation search"
        >
          <div className="flex items-center gap-2 border-b border-[var(--admin-border)] pb-3">
            <Search className="h-4 w-4 text-[var(--admin-text-secondary)]" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Jump to a page…"
              className="h-10 w-full bg-transparent text-sm text-[var(--admin-text-primary)] outline-none placeholder:text-[var(--admin-text-secondary)]"
              autoFocus
            />
            <Dialog.Close asChild>
              <button type="button" className="rounded-md p-2 text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-muted)]" aria-label="Close search">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>
          <ul className="mt-3 max-h-72 overflow-y-auto admin-scrollbar-thin">
            {filtered.length === 0 ? (
              <li className="px-2 py-6 text-center text-sm text-[var(--admin-text-secondary)]">No matching destinations.</li>
            ) : (
              filtered.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-muted)]"
                  >
                    <AdminNavIcon name={item.icon} className="h-4 w-4 text-[var(--admin-primary)]" />
                    {item.label}
                  </Link>
                </li>
              ))
            )}
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
