"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { StatusControl } from "@/components/admin/dining-desk";
import { AdminDetailDrawer } from "@/components/admin-v2/dialogs/admin-detail-drawer";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { formatHotelDateTime } from "@/lib/admin/timezone";

export type OrderRow = {
  id: string;
  code: string;
  guestName: string;
  reservationCode?: string;
  currency: string;
  total: number;
  itemsSummary: string;
  status: string;
  version: number;
  createdAt: string;
};

const STATUSES = ["RECEIVED", "PREPARING", "READY", "COMPLETED", "CANCELLED"] as const;
export function OrdersWorkspace({
  orders,
  boardBuckets,
  boardActiveTotal,
}: {
  orders: OrderRow[];
  boardBuckets?: Record<string, OrderRow[]>;
  boardActiveTotal?: number;
}) {
  const router = useRouter();
  const [view, setView] = useState<"table" | "board">("table");
  const [selected, setSelected] = useState<OrderRow | null>(null);

  useEffect(() => {
    if (view !== "board") return;
    let timer: number | undefined;
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
      timer = window.setTimeout(tick, 30_000);
    };
    timer = window.setTimeout(tick, 30_000);
    return () => window.clearTimeout(timer);
  }, [view, router]);

  const columns = useMemo(() => {
    const map = new Map<string, OrderRow[]>();
    for (const status of STATUSES) {
      map.set(status, boardBuckets?.[status] ?? orders.filter((o) => o.status === status));
    }
    return map;
  }, [orders, boardBuckets]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setView("table")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            view === "table"
              ? "bg-[var(--admin-primary)] text-white"
              : "ring-1 ring-[var(--admin-border)] text-[var(--admin-text-secondary)]"
          }`}
        >
          Table
        </button>
        <button
          type="button"
          onClick={() => setView("board")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
            view === "board"
              ? "bg-[var(--admin-primary)] text-white"
              : "ring-1 ring-[var(--admin-border)] text-[var(--admin-text-secondary)]"
          }`}
        >
          Status board
        </button>
        <AdminButton type="button" size="sm" variant="secondary" className="ml-auto" onClick={() => router.refresh()}>
          Refresh
        </AdminButton>
        <span className="text-sm text-[var(--admin-text-secondary)]">
          {boardActiveTotal ?? 0} active orders (all pages)
        </span>
      </div>

      {view === "board" ? (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
          {STATUSES.map((status) => (
            <section
              key={status}
              className="rounded-xl bg-[var(--admin-surface)] p-3 ring-1 ring-[var(--admin-border)]"
              aria-label={`${status} orders`}
            >
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--admin-text-secondary)]">
                {status} ({columns.get(status)?.length ?? 0} shown)
              </h3>
              <ul className="space-y-2">
                {(columns.get(status) ?? []).length === 0 ? (
                  <li className="text-xs text-[var(--admin-text-secondary)]">None</li>
                ) : (
                  (columns.get(status) ?? []).map((order) => (
                    <li key={order.id} className="rounded-lg bg-[var(--admin-surface-muted)] p-2 text-sm">
                      <button type="button" className="text-left" onClick={() => setSelected(order)}>
                      <p className="font-medium">{order.code}</p>
                      <p className="text-xs text-[var(--admin-text-secondary)]">{order.guestName}</p>
                      <p className="mt-1 text-xs">
                        {order.currency} {order.total}
                      </p>
                      </button>
                      <div className="mt-2">
                        <StatusControl
                          id={order.id}
                          version={order.version}
                          status={order.status}
                          kind="orders"
                          options={[...STATUSES]}
                        />
                      </div>
                    </li>
                  ))
                )}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-[var(--admin-surface)] ring-1 ring-[var(--admin-border)]">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--admin-border)] bg-[var(--admin-surface-muted)] text-xs uppercase tracking-wide text-[var(--admin-text-secondary)]">
              <tr>
                <th className="px-5 py-4 font-medium">Code</th>
                <th className="px-5 py-4 font-medium">Guest</th>
                <th className="px-5 py-4 font-medium">Reservation</th>
                <th className="px-5 py-4 font-medium">Total</th>
                <th className="px-5 py-4 font-medium">Items</th>
                <th className="px-5 py-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td className="px-5 py-10 text-[var(--admin-text-secondary)]" colSpan={6}>
                    No orders match your filters.
                  </td>
                </tr>
              ) : (
                orders.map((item) => (
                  <tr key={item.id} className="border-b border-[var(--admin-border)] last:border-0">
                    <td className="px-5 py-4">
                      <button type="button" className="font-medium underline-offset-2 hover:underline" onClick={() => setSelected(item)}>
                        {item.code}
                      </button>
                    </td>
                    <td className="px-5 py-4">{item.guestName}</td>
                    <td className="px-5 py-4">{item.reservationCode ?? "—"}</td>
                    <td className="px-5 py-4">
                      {item.currency} {item.total}
                    </td>
                    <td className="px-5 py-4">{item.itemsSummary}</td>
                    <td className="px-5 py-4">
                      <StatusControl
                        id={item.id}
                        version={item.version}
                        status={item.status}
                        kind="orders"
                        options={[...STATUSES]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
      <AdminDetailDrawer
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
        title={selected?.code ?? "Order"}
        description={selected ? formatHotelDateTime(new Date(selected.createdAt)) : undefined}
      >
        {selected ? (
          <dl className="space-y-3 text-sm">
            <OrderField label="Guest" value={selected.guestName} />
            <OrderField label="Reservation" value={selected.reservationCode ?? "—"} />
            <OrderField label="Total" value={`${selected.currency} ${selected.total}`} />
            <OrderField label="Items" value={selected.itemsSummary} />
            <div className="pt-2">
              <StatusControl
                id={selected.id}
                version={selected.version}
                status={selected.status}
                kind="orders"
                options={[...STATUSES]}
              />
            </div>
          </dl>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}

function OrderField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-[var(--admin-text-secondary)]">{label}</dt>
      <dd className="font-medium text-[var(--admin-text-primary)]">{value}</dd>
    </div>
  );
}