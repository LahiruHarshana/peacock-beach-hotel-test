"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Bell } from "lucide-react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";

type PreviewItem = {
  id: string;
  title: string;
  message: string;
  priority: string;
  category: string;
  createdAt: string;
  readAt: string | null;
  entityReference?: { deepLinkPath?: string };
  entityAccessible?: boolean;
};

type SummaryResponse = {
  ok: boolean;
  data?: { unread: number; preview: PreviewItem[] };
};

const POLL_ACTIVE_MS = 45_000;
const POLL_IDLE_MS = 120_000;

export function AdminNotificationBell() {
  const [unread, setUnread] = useState(0);
  const [preview, setPreview] = useState<PreviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    try {
      const res = await fetch("/api/admin/notifications/summary", {
        signal: controller.signal,
        headers: { accept: "application/json" },
      });
      if (res.status === 401 || res.status === 403) {
        setError("Session expired");
        return;
      }
      if (!res.ok) throw new Error("Unable to load notifications");
      const json = (await res.json()) as SummaryResponse;
      if (!json.ok || !json.data) throw new Error("Invalid response");
      setUnread(json.data.unread);
      setPreview(json.data.preview);
      setError(null);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError("Connection error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
    const schedule = () => {
      const hidden = typeof document !== "undefined" && document.hidden;
      const delay = hidden ? POLL_IDLE_MS : POLL_ACTIVE_MS;
      timer.current = setTimeout(async () => {
        await refresh();
        schedule();
      }, delay);
    };
    schedule();
    const onVisibility = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", onVisibility);
      inFlight.current?.abort();
    };
  }, [refresh]);

  const markRead = async (id: string) => {
    await fetch(`/api/admin/notifications/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ read: true }),
    });
    await refresh();
  };

  const markAllRead = async () => {
    await fetch("/api/admin/notifications/read-all", { method: "POST" });
    await refresh();
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <AdminButton type="button" variant="ghost" size="sm" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
          <span className="relative inline-flex">
            <Bell className="h-5 w-5" aria-hidden />
            {unread > 0 ? (
              <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--admin-accent)] px-1 text-[10px] font-semibold text-[#102E30]">
                {unread > 99 ? "99+" : unread}
              </span>
            ) : null}
          </span>
        </AdminButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          className="z-50 w-[min(24rem,calc(100vw-2rem))] rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2 shadow-[var(--admin-shadow-md)]"
        >
          <div className="flex items-center justify-between px-2 py-1">
            <p className="text-sm font-semibold text-[var(--admin-text-primary)]">Notifications</p>
            <button
              type="button"
              className="text-xs text-[var(--admin-accent)] hover:underline"
              onClick={() => void markAllRead()}
            >
              Mark all read
            </button>
          </div>
          {loading ? <p className="px-2 py-3 text-sm text-[var(--admin-text-secondary)]">Loading…</p> : null}
          {error ? <p className="px-2 py-3 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
          {!loading && !error && preview.length === 0 ? (
            <p className="px-2 py-3 text-sm text-[var(--admin-text-secondary)]">No notifications yet.</p>
          ) : null}
          <ul className="max-h-80 overflow-y-auto">
            {preview.map((item) => (
              <li key={item.id} className="border-t border-[var(--admin-border)] first:border-t-0">
                <div className={`px-2 py-2 ${item.readAt ? "opacity-80" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-[var(--admin-text-primary)]">{item.title}</p>
                    {!item.readAt ? <AdminStatusBadge status="UNREAD" /> : null}
                  </div>
                  <p className="mt-1 text-xs text-[var(--admin-text-secondary)] line-clamp-2">{item.message}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {item.entityAccessible && item.entityReference?.deepLinkPath ? (
                      <Link
                        href={item.entityReference.deepLinkPath}
                        className="text-xs font-medium text-[var(--admin-accent)] hover:underline"
                        onClick={() => void markRead(item.id)}
                      >
                        Open
                      </Link>
                    ) : null}
                    {!item.readAt ? (
                      <button
                        type="button"
                        className="text-xs text-[var(--admin-text-secondary)] hover:underline"
                        onClick={() => void markRead(item.id)}
                      >
                        Mark read
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <DropdownMenu.Separator className="my-1 h-px bg-[var(--admin-border)]" />
          <DropdownMenu.Item asChild>
            <Link href="/admin/notifications" className="block cursor-pointer rounded-md px-2 py-2 text-sm outline-none hover:bg-[var(--admin-surface-muted)]">
              View all notifications
            </Link>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}