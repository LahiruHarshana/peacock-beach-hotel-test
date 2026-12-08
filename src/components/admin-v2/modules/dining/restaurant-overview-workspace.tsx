"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";

type OverviewPayload = {
  date: string;
  metrics: {
    reservationsToday: number;
    guestsExpectedToday: number;
    guestsCurrentlySeated: number;
    availableOperationalTables: number;
    occupiedTables: number;
    waitingParties: number;
    activeOrders: number;
    ordersPreparing: number;
    ordersReady: number;
    ordersReceived: number;
    completedOrdersToday: number;
  };
  upcomingReservations: Array<{
    id: string;
    code: string;
    time: number;
    guests: number;
    tableName: string;
    guestName: string;
  }>;
};

export function RestaurantOverviewWorkspace() {
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/admin/dining/overview");
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? "Failed to load overview");
      return;
    }
    setData(json.data as OverviewPayload);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial client fetch
    void load();
  }, [load]);

  if (error) return <p className="text-sm text-[var(--admin-error)]">{error}</p>;
  if (!data) return <p className="text-sm text-[var(--admin-text-secondary)]">Loading restaurant overview…</p>;

  const m = data.metrics;
  const cards = [
    { label: "Reservations today", value: m.reservationsToday },
    { label: "Guests expected", value: m.guestsExpectedToday },
    { label: "Currently seated", value: m.guestsCurrentlySeated },
    { label: "Available tables", value: m.availableOperationalTables },
    { label: "Occupied tables", value: m.occupiedTables },
    { label: "Waiting parties", value: m.waitingParties },
    { label: "Active orders", value: m.activeOrders },
    { label: "Preparing", value: m.ordersPreparing },
    { label: "Ready to serve", value: m.ordersReady },
    { label: "Completed today", value: m.completedOrdersToday },
  ];

  return (
    <div className="space-y-6">
      <p className="text-xs text-[var(--admin-text-secondary)]">Business date (Asia/Colombo): {data.date}</p>
      <OverviewSection className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => (
          <AdminCard key={card.label}>
            <AdminCardBody>
              <p className="text-xs font-medium uppercase text-[var(--admin-text-secondary)]">{card.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{card.value}</p>
            </AdminCardBody>
          </AdminCard>
        ))}
      </OverviewSection>
      <OverviewSection className="flex flex-wrap gap-2">
        <Link
          href="/admin/dining/reservations"
          className="inline-flex items-center rounded-lg bg-[var(--admin-primary)] px-3 py-1.5 text-sm font-medium text-white"
        >
          Add reservation
        </Link>
        <Link
          href="/admin/dining/walk-ins"
          className="inline-flex items-center rounded-lg border border-[var(--admin-border)] px-3 py-1.5 text-sm font-medium"
        >
          Register walk-in
        </Link>
        <Link
          href="/admin/dining/floor-plan"
          className="inline-flex items-center rounded-lg border border-[var(--admin-border)] px-3 py-1.5 text-sm font-medium"
        >
          Allocate table
        </Link>
        <Link
          href="/admin/dining/kitchen"
          className="inline-flex items-center rounded-lg border border-[var(--admin-border)] px-3 py-1.5 text-sm font-medium"
        >
          Kitchen display
        </Link>
        <Link
          href="/admin/dining/orders"
          className="inline-flex items-center rounded-lg border border-[var(--admin-border)] px-3 py-1.5 text-sm font-medium"
        >
          Active orders
        </Link>
      </OverviewSection>
      <section>
        <h2 className="text-base font-semibold">Upcoming reservations</h2>
        <ul className="mt-2 space-y-2">
          {data.upcomingReservations.length === 0 ? (
            <li className="text-sm text-[var(--admin-text-secondary)]">No confirmed reservations remaining today.</li>
          ) : (
            data.upcomingReservations.map((row) => (
              <li key={row.id} className="rounded-lg border border-[var(--admin-border)] px-3 py-2 text-sm">
                <span className="font-mono text-xs">{row.code}</span> · {row.tableName} · {row.guests} guests · {formatMinutes(row.time)}
              </li>
            ))
          )}
        </ul>
      </section>
    </div>
  );
}

function formatMinutes(total: number) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function OverviewSection({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className}>{children}</div>;
}