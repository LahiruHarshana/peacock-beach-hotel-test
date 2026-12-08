"use client";

import { AdminStatCard } from "@/components/admin-v2/ui/admin-stat-card";
import { BarChart3 } from "lucide-react";
import { AnalyticsBarChart, AnalyticsTimeSeriesChart } from "@/components/admin-v2/modules/analytics/admin-analytics-charts";

type RestaurantSnapshot = Awaited<ReturnType<typeof import("@/server/services/dining-operations").getRestaurantReports>> & {
  ordersByDay?: { label: string; value: number }[];
};

export function RestaurantAnalyticsWorkspace({ snapshot }: { snapshot: RestaurantSnapshot }) {
  const noShow =
    snapshot.noShowRate != null ? `${Math.round(snapshot.noShowRate * 1000) / 10}%` : "—";
  const cancel =
    snapshot.cancellationRate != null ? `${Math.round(snapshot.cancellationRate * 1000) / 10}%` : "—";
  const avgOrder =
    snapshot.orderVolume > 0 ? Math.round(snapshot.grossRecordedOrderValue / snapshot.orderVolume) : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AdminStatCard label="Reservations" value={snapshot.reservationTotal} icon={BarChart3} />
        <AdminStatCard label="Guest arrivals (SEATED)" value={snapshot.guestArrivals} icon={BarChart3} />
        <AdminStatCard label="Walk-in sessions" value={snapshot.walkInSessionCount} icon={BarChart3} />
        <AdminStatCard label="Orders" value={snapshot.orderVolume} icon={BarChart3} />
        <AdminStatCard label="Gross recorded value" value={snapshot.grossRecordedOrderValue} icon={BarChart3} />
        <AdminStatCard label="Avg recorded order" value={avgOrder ?? 0} hint={avgOrder == null ? "—" : undefined} icon={BarChart3} />
        <AdminStatCard label="No-show rate" value={0} hint={noShow} icon={BarChart3} />
        <AdminStatCard label="Cancellation rate" value={0} hint={cancel} icon={BarChart3} />
        <AdminStatCard
          label="Avg seating (min)"
          value={snapshot.averageSeatingDurationMinutes ?? 0}
          hint={snapshot.averageSeatingDurationMinutes == null ? "No closed sessions" : undefined}
          icon={BarChart3}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {snapshot.ordersByDay?.length ? (
          <AnalyticsTimeSeriesChart title="Orders created (daily)" data={snapshot.ordersByDay} valueLabel="Orders" />
        ) : null}
        <AnalyticsBarChart
          title="Reservation status"
          data={snapshot.reservationsByStatus.map((r) => ({ label: String(r._id), value: r.count }))}
          valueLabel="Reservations"
        />
        <AnalyticsBarChart
          title="Order status"
          data={snapshot.ordersByStatus.map((r) => ({ label: String(r._id), value: r.count }))}
          valueLabel="Orders"
        />
        <AnalyticsBarChart
          title="Popular menu items"
          data={snapshot.popularMenuItems.map((r) => ({ label: String(r._id), value: r.quantity }))}
          valueLabel="Quantity"
          emptyMessage="No order line items in range."
        />
      </div>
      <p className="text-xs text-[var(--admin-text-secondary)]">{snapshot.metricsNote}</p>
    </div>
  );
}