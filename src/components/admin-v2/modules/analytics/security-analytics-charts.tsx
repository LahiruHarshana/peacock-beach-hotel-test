"use client";

import { AnalyticsBarChart } from "@/components/admin-v2/modules/analytics/admin-analytics-charts";

export function SecurityAnalyticsCharts({ eventsByType }: { eventsByType: Record<string, number> }) {
  const data = Object.entries(eventsByType)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([label, value]) => ({ label, value }));
  return (
    <AnalyticsBarChart
      title="Security events by type"
      data={data}
      valueLabel="Events"
      emptyMessage="No security events recorded in this period."
    />
  );
}