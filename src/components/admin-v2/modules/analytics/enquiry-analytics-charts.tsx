"use client";

import type { EnquiryReportsSnapshot } from "@/server/queries/enquiry-reports";
import { AnalyticsBarChart, AnalyticsTimeSeriesChart } from "@/components/admin-v2/modules/analytics/admin-analytics-charts";

export function EnquiryAnalyticsCharts({ snapshot }: { snapshot: EnquiryReportsSnapshot }) {
  return (
    <div className="mb-6 grid gap-4 lg:grid-cols-2">
      <AnalyticsTimeSeriesChart
        title="Enquiries received (daily)"
        data={snapshot.receivedByDay.map((r) => ({ label: r.day, value: r.count }))}
        valueLabel="Enquiries"
      />
      <AnalyticsBarChart
        title="By channel"
        data={snapshot.byChannel.map((r) => ({ label: r.channel, value: r.count }))}
        valueLabel="Enquiries"
      />
      <AnalyticsBarChart
        title="Status mix (cohort in range)"
        data={snapshot.byStatus.map((r) => ({ label: r.status, value: r.count }))}
        valueLabel="Enquiries"
      />
    </div>
  );
}