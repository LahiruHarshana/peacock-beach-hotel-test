"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { StatusControl } from "@/components/admin/dining-desk";
import { AdminDetailDrawer } from "@/components/admin-v2/dialogs/admin-detail-drawer";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { formatHotelDateTime } from "@/lib/admin/timezone";
import { formatMinutes } from "@/lib/dining/slots";
import {
  WEBSITE_ORDER_GUEST_CONFIRMATION_MESSAGE,
  guestWhatsAppUrl,
} from "@/lib/dining/website-order-confirmation";
import { openWhatsAppHandoff } from "@/lib/whatsapp/open-handoff";

export type OrderRow = {
  id: string;
  code: string;
  guestName: string;
  phone?: string;
  reservationCode?: string;
  itemCount?: number;
  currency: string;
  total: number;
  itemsSummary: string;
  status: string;
  source?: string;
  version: number;
  createdAt: string;
};

const STATUSES = ["RECEIVED", "PREPARING", "READY", "COMPLETED", "CANCELLED"] as const;

function isWebsiteOrder(order: { source?: string }) {
  return order.source === "PUBLIC";
}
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
      map.set(
        status,
        boardBuckets?.[status] ?? orders.filter((o) => o.status === status && !isWebsiteOrder(o)),
      );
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
                      {!isWebsiteOrder(order) ? (
                        <div className="mt-2">
                          <StatusControl
                            id={order.id}
                            version={order.version}
                            status={order.status}
                            kind="orders"
                            options={[...STATUSES]}
                          />
                        </div>
                      ) : null}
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
                <th className="px-5 py-4 font-medium">Phone</th>
                <th className="px-5 py-4 font-medium">Reservation</th>
                <th className="px-5 py-4 font-medium">Items</th>
                <th className="px-5 py-4 font-medium">Total</th>
                <th className="px-5 py-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td className="px-5 py-10 text-[var(--admin-text-secondary)]" colSpan={7}>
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
                    <td className="px-5 py-4">{item.phone ?? "—"}</td>
                    <td className="px-5 py-4">{item.reservationCode ?? "Walk-in"}</td>
                    <td className="px-5 py-4">{item.itemCount ?? "—"}</td>
                    <td className="px-5 py-4">
                      {item.currency} {item.total}
                    </td>
                    <td className="px-5 py-4">
                      {isWebsiteOrder(item) ? (
                        <span className="text-xs text-[var(--admin-text-secondary)]">Website · confirm in drawer</span>
                      ) : (
                        <StatusControl
                          id={item.id}
                          version={item.version}
                          status={item.status}
                          kind="orders"
                          options={[...STATUSES]}
                        />
                      )}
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
        {selected ? <OrderDetailPanel orderId={selected.id} fallback={selected} /> : null}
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

type OrderDetail = {
  id: string;
  code: string;
  guestName: string;
  email?: string;
  phone?: string;
  reservationCode?: string;
  tableName?: string;
  currency: string;
  total: number;
  status: string;
  version: number;
  source?: string;
  acknowledgedAt?: string;
  tableSessionId?: string;
  notes?: string;
  items: Array<{ quantity: number; name: { en: string }; unitPrice: number; lineTotal: number }>;
  statusAt?: {
    receivedAt?: string;
    preparingAt?: string;
    readyAt?: string;
    completedAt?: string;
    cancelledAt?: string;
  };
  createdAt: string;
};

type ReservationSummary = {
  id: string;
  code: string;
  date: string;
  startMinutes: number;
  guests: number;
  tableName: string;
  status: string;
};

type ActivityRow = { action: string; previousState?: string; newState?: string; at: string };

function OrderDetailPanel({ orderId, fallback }: { orderId: string; fallback: OrderRow }) {
  const router = useRouter();
  const [detail, setDetail] = useState<OrderDetail | null>(null);
  const [reservation, setReservation] = useState<ReservationSummary | null>(null);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setError(null);
      const [orderRes, actRes] = await Promise.all([
        fetch(`/api/admin/dining/orders/${orderId}`),
        fetch(`/api/admin/dining/orders/${orderId}/activities`),
      ]);
      const orderJson = await orderRes.json();
      const actJson = await actRes.json();
      if (cancelled) return;
      if (!orderJson.ok) {
        setError(orderJson.error?.message ?? "Could not load order");
        return;
      }
      const raw = orderJson.data.order;
      setDetail({
        id: String(raw._id ?? raw.id),
        code: raw.code,
        guestName: raw.guestName,
        email: raw.email,
        phone: raw.phone,
        reservationCode: raw.reservationCode,
        tableName: raw.tableName,
        currency: raw.currency,
        total: raw.total,
        status: raw.status,
        version: raw.version,
        source: raw.source,
        acknowledgedAt: raw.acknowledgedAt,
        tableSessionId: raw.tableSessionId,
        notes: raw.notes,
        items: raw.items ?? [],
        statusAt: raw.statusAt,
        createdAt: raw.createdAt,
      });
      setReservation(orderJson.data.reservation ?? null);
      if (actJson.ok) setActivities(actJson.data.items ?? []);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const order = detail;
  const websiteOrder = isWebsiteOrder(order ?? fallback);
  const acknowledged = Boolean(order?.acknowledgedAt);
  const guestPhone = order?.phone ?? fallback.phone ?? "";
  const whatsAppUrl = acknowledged ? guestWhatsAppUrl(guestPhone) : null;

  async function confirmWebsiteOrder() {
    setConfirmBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/dining/orders/${orderId}/acknowledge`, { method: "POST" });
      const json = await res.json();
      if (!json.ok) {
        setError(json.error?.message ?? "Could not confirm order");
        return;
      }
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              version: json.data.version ?? prev.version + 1,
              acknowledgedAt: json.data.acknowledgedAt ?? new Date().toISOString(),
            }
          : prev,
      );
      router.refresh();
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <div className="space-y-4 text-sm">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <dl className="space-y-3">
      <OrderField label="Guest" value={order?.guestName ?? fallback.guestName} />
      <OrderField label="Phone" value={order?.phone ?? fallback.phone ?? "—"} />
      <OrderField label="Email" value={order?.email ?? "—"} />
      <OrderField label="Source" value={order?.source ?? "PUBLIC"} />
      <OrderField label="Reservation" value={order?.reservationCode ?? fallback.reservationCode ?? "Walk-in"} />
      {reservation ? (
        <div>
          <dt className="text-xs text-[var(--admin-text-secondary)]">Linked table</dt>
          <dd className="font-medium">
            <a href="/admin/dining/reservations" className="text-[var(--admin-primary)] hover:underline">
              {reservation.code}
            </a>
            {" · "}
            {reservation.date} {formatMinutes(reservation.startMinutes)} · {reservation.guests} guests · {reservation.tableName}
          </dd>
        </div>
      ) : order?.tableName ? (
        <OrderField label="Table" value={order.tableName} />
      ) : null}
      {order?.notes ? <OrderField label="Notes" value={order.notes} /> : null}
      </dl>
      <div className="overflow-x-auto rounded-lg ring-1 ring-[var(--admin-border)]">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[var(--admin-surface-muted)] text-xs uppercase text-[var(--admin-text-secondary)]">
            <tr>
              <th className="px-3 py-2 font-medium">Item</th>
              <th className="px-3 py-2 font-medium">Qty</th>
              <th className="px-3 py-2 font-medium">Price</th>
              <th className="px-3 py-2 font-medium">Line</th>
            </tr>
          </thead>
          <tbody>
            {(order?.items ?? []).map((line, index) => (
              <tr key={`${line.name.en}-${index}`} className="border-t border-[var(--admin-border)]">
                <td className="px-3 py-2">{line.name.en}</td>
                <td className="px-3 py-2">{line.quantity}</td>
                <td className="px-3 py-2">{line.unitPrice}</td>
                <td className="px-3 py-2">{line.lineTotal}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-base font-semibold">
        Total {order?.currency ?? fallback.currency} {order?.total ?? fallback.total}
      </p>
      <dl className="space-y-3">
      {order?.statusAt ? (
        <div>
          <dt className="text-xs text-[var(--admin-text-secondary)]">Timeline</dt>
          <dd className="mt-1 space-y-1 text-xs">
            {order.statusAt.receivedAt ? <p>Received: {formatHotelDateTime(new Date(order.statusAt.receivedAt))}</p> : null}
            {order.statusAt.preparingAt ? <p>Preparing: {formatHotelDateTime(new Date(order.statusAt.preparingAt))}</p> : null}
            {order.statusAt.readyAt ? <p>Ready: {formatHotelDateTime(new Date(order.statusAt.readyAt))}</p> : null}
            {order.statusAt.completedAt ? <p>Completed: {formatHotelDateTime(new Date(order.statusAt.completedAt))}</p> : null}
          </dd>
        </div>
      ) : null}
      {activities.length > 0 ? (
        <div>
          <dt className="text-xs text-[var(--admin-text-secondary)]">Activity</dt>
          <dd className="mt-1 max-h-40 space-y-1 overflow-y-auto text-xs">
            {activities.map((row, idx) => (
              <p key={idx}>
                {formatHotelDateTime(new Date(row.at))} — {row.action}
                {row.newState ? ` → ${row.newState}` : ""}
              </p>
            ))}
          </dd>
        </div>
      ) : null}
      {websiteOrder ? (
        <div className="space-y-3 border-t border-[var(--admin-border)] pt-4">
          {!acknowledged ? (
            <AdminButton type="button" size="sm" disabled={confirmBusy} onClick={() => void confirmWebsiteOrder()}>
              {confirmBusy ? "Confirming…" : "Confirm order"}
            </AdminButton>
          ) : (
            <p className="rounded-lg bg-[var(--admin-surface-muted)] p-3 text-sm leading-relaxed text-[var(--admin-text-primary)]">
              {WEBSITE_ORDER_GUEST_CONFIRMATION_MESSAGE}
            </p>
          )}
          {acknowledged && whatsAppUrl ? (
            <AdminButton
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => openWhatsAppHandoff(whatsAppUrl)}
            >
              Message guest on WhatsApp
            </AdminButton>
          ) : null}
          {acknowledged && !whatsAppUrl ? (
            <p className="text-xs text-[var(--admin-text-secondary)]">Add a valid guest phone number to open WhatsApp.</p>
          ) : null}
        </div>
      ) : (
        <div className="pt-2">
          <StatusControl
            key={`${orderId}-${order?.version ?? fallback.version}-${order?.status ?? fallback.status}`}
            id={orderId}
            version={order?.version ?? fallback.version}
            status={order?.status ?? fallback.status}
            kind="orders"
            options={[...STATUSES]}
          />
        </div>
      )}
    </dl>
    </div>
  );
}