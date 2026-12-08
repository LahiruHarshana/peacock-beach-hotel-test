"use client";

import type { ExecutiveOverview } from "@/server/services/analytics/overview";
import { AdminStatCard } from "@/components/admin-v2/ui/admin-stat-card";
import { AdminCard, AdminCardBody, AdminCardHeader } from "@/components/admin-v2/ui/admin-card";
import { BarChart3 } from "lucide-react";
import { computeComparison, formatAbsoluteDelta } from "@/lib/analytics/comparison";
import { AnalyticsBarChart, AnalyticsTimeSeriesChart } from "@/components/admin-v2/modules/analytics/admin-analytics-charts";
import { METRIC_REGISTRY } from "@/lib/analytics/metric-registry";
import Link from "next/link";

export function AnalyticsOverviewWorkspace({ overview }: { overview: ExecutiveOverview }) {
  const enquiryRate =
    overview.enquiries?.conversionRate != null
      ? `${Math.round(overview.enquiries.conversionRate * 1000) / 10}%`
      : "—";

  const enquiryTotalCompare = overview.enquiries?.compare
    ? computeComparison(overview.enquiries.totalNonSpam, overview.enquiries.compare.totalNonSpam)
    : null;

  const orderCompare = overview.restaurant?.compare
    ? computeComparison(overview.restaurant.orderVolume, overview.restaurant.compare.orderVolume)
    : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {overview.enquiries ? (
          <>
            <ComparisonStat
              label="Enquiries (excl. spam)"
              value={overview.enquiries.totalNonSpam}
              comparison={enquiryTotalCompare}
            />
            <AdminStatCard label="Converted" value={overview.enquiries.converted} icon={BarChart3} />
            <AdminStatCard label="Conversion rate" value={0} hint={enquiryRate} icon={BarChart3} />
            <AdminStatCard label="Overdue follow-ups" value={overview.enquiries.overdueFollowUps} icon={BarChart3} />
            <AdminStatCard label="Due follow-ups" value={overview.enquiries.dueFollowUps} icon={BarChart3} />
          </>
        ) : null}
        {overview.restaurant ? (
          <>
            <AdminStatCard label="Reservations" value={overview.restaurant.reservationTotal} icon={BarChart3} />
            <ComparisonStat
              label="Orders"
              value={overview.restaurant.orderVolume}
              comparison={orderCompare}
            />
            <AdminStatCard
              label="Avg recorded order value"
              value={overview.restaurant.averageRecordedOrderValue ?? 0}
              hint="Not verified paid revenue"
              icon={BarChart3}
            />
            <AdminStatCard
              label="Gross recorded order value"
              value={overview.restaurant.grossRecordedOrderValue}
              hint="Recorded totals only"
              icon={BarChart3}
            />
          </>
        ) : null}
        {overview.media ? (
          <AdminStatCard
            label="Slot mapping integrity"
            value={overview.media.databaseSlotMappings}
            hint={`Expected ${overview.media.expectedSlotMappings}`}
            icon={BarChart3}
          />
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {overview.enquiries ? (
          <>
            <AnalyticsTimeSeriesChart
              title="Enquiries received (daily)"
              data={overview.enquiries.receivedByDay}
              valueLabel="Enquiries"
            />
            <AnalyticsBarChart
              title="Enquiry status mix (current cohort)"
              data={overview.enquiries.statusMix}
              valueLabel="Enquiries"
            />
          </>
        ) : null}
        {overview.restaurant ? (
          <>
            <AnalyticsTimeSeriesChart title="Orders created (daily)" data={overview.restaurant.ordersByDay} valueLabel="Orders" />
            <AnalyticsBarChart
              title="Reservation status (service dates)"
              data={overview.restaurant.reservationStatusMix}
              valueLabel="Reservations"
            />
          </>
        ) : null}
      </div>

      <AdminCard>
        <AdminCardHeader>
          <h3 className="text-sm font-semibold">Metric definitions</h3>
        </AdminCardHeader>
        <AdminCardBody className="space-y-2 text-xs text-[var(--admin-text-secondary)]">
          {METRIC_REGISTRY.slice(0, 5).map((metric) => (
            <p key={metric.id}>
              <strong className="text-[var(--admin-text-primary)]">{metric.name}:</strong> {metric.meaning}{" "}
              {metric.limitations ? `(${metric.limitations})` : ""}
            </p>
          ))}
          <Link href="/admin/reports" className="inline-block text-[var(--admin-accent)] underline-offset-2 hover:underline">
            Open report center
          </Link>
        </AdminCardBody>
      </AdminCard>

      <AdminCard>
        <AdminCardHeader>
          <h3 className="text-sm font-semibold">Data sources</h3>
        </AdminCardHeader>
        <AdminCardBody>
          <p className="text-sm text-[var(--admin-text-secondary)]">{overview.dataSources.join(", ") || "No modules authorized."}</p>
        </AdminCardBody>
      </AdminCard>
    </div>
  );
}

function ComparisonStat({
  label,
  value,
  comparison,
}: {
  label: string;
  value: number;
  comparison: ReturnType<typeof computeComparison> | null;
}) {
  return (
    <AdminStatCard
      label={label}
      value={value}
      hint={
        comparison?.previous != null
          ? `Δ ${formatAbsoluteDelta(comparison.absolute)} · ${comparison.percentLabel}`
          : undefined
      }
      icon={BarChart3}
    />
  );
}
