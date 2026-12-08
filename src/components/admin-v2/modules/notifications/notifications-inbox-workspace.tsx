"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { formatHotelDateTime } from "@/lib/admin/timezone";

type NotificationRow = {
  id: string;
  title: string;
  message: string;
  category: string;
  priority: string;
  createdAt: string;
  readAt: string | null;
  archivedAt: string | null;
  entityReference?: { deepLinkPath?: string };
  entityAccessible?: boolean;
};

export function NotificationsInboxWorkspace() {
  const router = useRouter();
  const params = useSearchParams();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const status = params.get("status") ?? "all";
  const category = params.get("category") ?? "ALL";
  const page = Number(params.get("page") ?? "1");

  const load = useCallback(async () => {
    setLoading(true);
    const q = new URLSearchParams({ status, page: String(page), pageSize: "25" });
    if (category !== "ALL") q.set("category", category);
    const res = await fetch(`/api/admin/notifications?${q.toString()}`);
    const json = await res.json();
    if (!json.ok) {
      toast.error(json.error?.message ?? "Failed to load notifications");
      setLoading(false);
      return;
    }
    setItems(json.data.items);
    setTotal(json.data.total);
    setLoading(false);
  }, [status, category, page]);

  useEffect(() => {
    queueMicrotask(() => {
      void load();
    });
  }, [load]);

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    router.push(`/admin/notifications?${next.toString()}`);
  };

  const patchOne = async (id: string, body: Record<string, boolean>) => {
    await fetch(`/api/admin/notifications/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    await load();
  };

  return (
    <div className="space-y-4">
      <AdminCard>
        <AdminCardBody className="flex flex-wrap gap-2">
          {["all", "unread", "read", "archived"].map((s) => (
            <AdminButton
              key={s}
              type="button"
              size="sm"
              variant={status === s ? "primary" : "secondary"}
              onClick={() => setFilter("status", s)}
            >
              {s.replace("_", " ")}
            </AdminButton>
          ))}
          <select
            className="ml-auto h-9 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 text-sm"
            value={category}
            onChange={(e) => setFilter("category", e.target.value)}
            aria-label="Category filter"
          >
            <option value="ALL">All modules</option>
            {["enquiry", "reservation", "order", "content", "media", "staff", "security", "reminder"].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </AdminCardBody>
      </AdminCard>

      <AdminCard>
        <AdminCardBody>
          {loading ? <p className="text-sm text-[var(--admin-text-secondary)]">Loading…</p> : null}
          {!loading && items.length === 0 ? (
            <p className="text-sm text-[var(--admin-text-secondary)]">No notifications in this view.</p>
          ) : null}
          <ul className="divide-y divide-[var(--admin-border)]">
            {items.map((row) => (
              <li key={row.id} className="py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-[var(--admin-text-primary)]">{row.title}</p>
                    <p className="mt-1 text-sm text-[var(--admin-text-secondary)]">{row.message}</p>
                    <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">
                      {formatHotelDateTime(new Date(row.createdAt))} · {row.category}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <AdminStatusBadge status={row.priority} />
                    {!row.readAt && !row.archivedAt ? <AdminStatusBadge status="UNREAD" /> : null}
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {row.entityAccessible && row.entityReference?.deepLinkPath ? (
                    <Link href={row.entityReference.deepLinkPath} className="text-sm text-[var(--admin-accent)] hover:underline">
                      Open source
                    </Link>
                  ) : null}
                  {!row.readAt ? (
                    <button type="button" className="text-sm hover:underline" onClick={() => void patchOne(row.id, { read: true })}>
                      Mark read
                    </button>
                  ) : (
                    <button type="button" className="text-sm hover:underline" onClick={() => void patchOne(row.id, { read: false })}>
                      Mark unread
                    </button>
                  )}
                  {!row.archivedAt ? (
                    <button type="button" className="text-sm hover:underline" onClick={() => void patchOne(row.id, { archived: true })}>
                      Archive
                    </button>
                  ) : (
                    <button type="button" className="text-sm hover:underline" onClick={() => void patchOne(row.id, { archived: false })}>
                      Restore
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-[var(--admin-text-secondary)]">
            Showing {items.length} of {total}
          </p>
        </AdminCardBody>
      </AdminCard>
    </div>
  );
}