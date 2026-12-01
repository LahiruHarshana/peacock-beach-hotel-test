"use client";

import type { EnquiryReportsSnapshot } from "@/server/queries/enquiry-reports";
import { AdminCard, AdminCardBody, AdminCardHeader } from "@/components/admin-v2/ui/admin-card";
import { AdminStatCard } from "@/components/admin-v2/ui/admin-stat-card";
import { BarChart3 } from "lucide-react";

export function EnquiryReportsWorkspace({ snapshot, canExport }: { snapshot: EnquiryReportsSnapshot; canExport: boolean }) {
  const rate =
    snapshot.conversionRate != null ? `${Math.round(snapshot.conversionRate * 1000) / 10}%` : "—";

  return (
    <div className="space-y-6">
      <ReportStatGrid snapshot={snapshot} rate={rate} />
      {canExport ? (
        <p className="text-xs text-[var(--admin-text-secondary)]">
          CSV export available via <code>?format=csv</code> on the reports API (no guest PII).
        </p>
      ) : null}
      <div className="grid gap-4 md:grid-cols-2">
        <ReportTable title="By status" rows={snapshot.byStatus.map((r) => ({ label: r.status, value: r.count }))} />
        <ReportTable title="By channel" rows={snapshot.byChannel.map((r) => ({ label: r.channel, value: r.count }))} />
        <ReportTable title="By room" rows={snapshot.byRoom.map((r) => ({ label: r.roomTitle, value: r.count }))} />
        <ReportTable title="Received (daily)" rows={snapshot.receivedByDay.map((r) => ({ label: r.day, value: r.count }))} />
      </div>
    </div>
  );
}

function ReportStatGrid({ snapshot, rate }: { snapshot: EnquiryReportsSnapshot; rate: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <AdminStatCard label="Enquiries (excl. spam)" value={snapshot.totalNonSpam} icon={BarChart3} />
      <AdminStatCard label="Converted" value={snapshot.converted} icon={BarChart3} />
      <AdminStatCard label="Conversion rate" value={0} hint={rate} icon={BarChart3} />
      <AdminStatCard label="Unassigned active" value={snapshot.unassignedActive} icon={BarChart3} />
      <AdminStatCard label="Follow-ups pending" value={snapshot.followUpPending} icon={BarChart3} />
      <AdminStatCard label="Follow-ups completed" value={snapshot.followUpCompleted} icon={BarChart3} />
    </div>
  );
}

function ReportTable({ title, rows }: { title: string; rows: { label: string; value: number }[] }) {
  return (
    <AdminCard>
      <AdminCardHeader>
        <h3 className="text-sm font-semibold">{title}</h3>
      </AdminCardHeader>
      <AdminCardBody>
        {rows.length === 0 ? (
          <p className="text-sm text-[var(--admin-text-secondary)]">No data in this range.</p>
        ) : (
          <table className="w-full text-sm">
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-b border-[var(--admin-border)] last:border-0">
                  <td className="py-2 pr-4">{row.label}</td>
                  <td className="py-2 text-right font-medium">{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </AdminCardBody>
    </AdminCard>
  );
}