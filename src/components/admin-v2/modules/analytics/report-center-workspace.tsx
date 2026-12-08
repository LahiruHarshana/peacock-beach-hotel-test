"use client";

import type { ReportCatalogEntry } from "@/server/services/analytics/reports-catalog";
import Link from "next/link";
import { AdminCard, AdminCardBody, AdminCardHeader } from "@/components/admin-v2/ui/admin-card";

export function ReportCenterWorkspace({
  reports,
  canExport,
}: {
  reports: ReportCatalogEntry[];
  canExport: boolean;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {reports.map((report) => (
        <AdminCard key={report.id}>
          <AdminCardHeader>
            <h3 className="text-sm font-semibold">{report.title}</h3>
            <p className="text-xs text-[var(--admin-text-secondary)]">{report.category}</p>
          </AdminCardHeader>
          <AdminCardBody className="space-y-3">
            <p className="text-sm text-[var(--admin-text-secondary)]">{report.description}</p>
            <div className="flex flex-wrap gap-2">
              {report.moduleHref ? (
                <Link
                  href={report.moduleHref}
                  className="text-sm font-medium text-[var(--admin-accent)] underline-offset-2 hover:underline"
                >
                  Open module
                </Link>
              ) : null}
              {report.supportsCsv && canExport ? (
                <a
                  href={`/api/admin/reports/${report.id}/export?preset=last_30_days&compare=0`}
                  className="text-sm font-medium text-[var(--admin-accent)] underline-offset-2 hover:underline"
                >
                  Export CSV (last 30 days)
                </a>
              ) : null}
            </div>
          </AdminCardBody>
        </AdminCard>
      ))}
    </div>
  );
}