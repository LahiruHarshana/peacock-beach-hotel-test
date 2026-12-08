import "server-only";
import type { UserRole } from "@/lib/auth/roles";
import { csvEscapeCell } from "@/lib/enquiries/csv";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { REPORT_CATALOG } from "@/server/services/analytics/reports-catalog";
import { DomainError } from "@/lib/errors/api";
import { loadEnquiryReports } from "@/server/queries/enquiry-reports";
import { getRestaurantReports } from "@/server/services/dining-operations";
import { loadExecutiveOverview } from "@/server/services/analytics/overview";
import { loadSecurityAnalytics } from "@/server/services/analytics/security";
import { writeAuditLog } from "@/server/audit/write-audit-log";
import type { NormalizedAnalyticsRange } from "@/lib/analytics/date-range";

export const REPORT_EXPORT_ROW_LIMIT = 5000;

export async function exportReportCsv(input: {
  reportId: string;
  role: UserRole;
  range: NormalizedAnalyticsRange;
  actorId: string;
  requestId?: string;
}): Promise<{ filename: string; body: string }> {
  const entry = REPORT_CATALOG.find((row) => row.id === input.reportId);
  if (!entry || !entry.supportsCsv) {
    throw new DomainError("NOT_FOUND", "Report export not available.", 404);
  }
  const analyticsModule = reportIdToModule(input.reportId);
  if (!analyticsModule || !roleHasAnalyticsModule(input.role, analyticsModule)) {
    throw new DomainError("FORBIDDEN", "Report export not permitted.", 403);
  }

  const generatedAt = new Date().toISOString();
  const header = [
    `# report=${csvEscapeCell(input.reportId)}`,
    `# generated_at=${csvEscapeCell(generatedAt)}`,
    `# from=${csvEscapeCell(input.range.from)}`,
    `# to=${csvEscapeCell(input.range.to)}`,
    "",
  ];

  let rows: string[] = [];
  switch (input.reportId) {
    case "enquiry-performance": {
      const snapshot = await loadEnquiryReports(input.range.from, input.range.to);
      rows = [
        "metric,value",
        `total_non_spam,${snapshot.totalNonSpam}`,
        `converted,${snapshot.converted}`,
        `conversion_rate,${snapshot.conversionRate ?? ""}`,
        "",
        "status,count",
        ...snapshot.byStatus.slice(0, REPORT_EXPORT_ROW_LIMIT).map((r) => `${csvEscapeCell(r.status)},${r.count}`),
      ];
      break;
    }
    case "restaurant-operations": {
      const snapshot = await getRestaurantReports(input.range.from, input.range.to);
      rows = [
        "metric,value",
        `reservation_total,${snapshot.reservationTotal}`,
        `guest_arrivals,${snapshot.guestArrivals}`,
        `walk_in_sessions,${snapshot.walkInSessionCount}`,
        `order_volume,${snapshot.orderVolume}`,
        `gross_recorded_order_value,${snapshot.grossRecordedOrderValue}`,
        `no_show_rate,${snapshot.noShowRate ?? ""}`,
        `cancellation_rate,${snapshot.cancellationRate ?? ""}`,
      ];
      break;
    }
    case "executive-summary": {
      const overview = await loadExecutiveOverview(input.role, input.range);
      rows = ["section,metric,value"];
      if (overview.enquiries) {
        rows.push(`enquiries,total_non_spam,${overview.enquiries.totalNonSpam}`);
        rows.push(`enquiries,converted,${overview.enquiries.converted}`);
        rows.push(`enquiries,conversion_rate,${overview.enquiries.conversionRate ?? ""}`);
      }
      if (overview.restaurant) {
        rows.push(`restaurant,reservations,${overview.restaurant.reservationTotal}`);
        rows.push(`restaurant,orders,${overview.restaurant.orderVolume}`);
        rows.push(`restaurant,gross_recorded_order_value,${overview.restaurant.grossRecordedOrderValue}`);
      }
      break;
    }
    case "staff-security-activity": {
      const security = await loadSecurityAnalytics(input.range.from, input.range.to);
      rows = [
        "event_type,count",
        ...Object.entries(security.eventsByType)
          .slice(0, REPORT_EXPORT_ROW_LIMIT)
          .map(([type, count]) => `${csvEscapeCell(type)},${count}`),
      ];
      break;
    }
    default:
      throw new DomainError("NOT_FOUND", "Report export not implemented.", 404);
  }

  await writeAuditLog({
    action: "analytics.report.export",
    targetType: "report",
    targetId: input.reportId,
    actorId: input.actorId,
    summary: `CSV ${input.reportId} ${input.range.from}..${input.range.to}`,
    requestId: input.requestId ?? "export",
  });

  return {
    filename: `${input.reportId}-${input.range.from}-${input.range.to}.csv`,
    body: [...header, ...rows].join("\n"),
  };
}

function reportIdToModule(reportId: string) {
  switch (reportId) {
    case "executive-summary":
      return "executive" as const;
    case "enquiry-performance":
      return "enquiries" as const;
    case "restaurant-operations":
      return "restaurant" as const;
    case "staff-security-activity":
      return "security" as const;
    default:
      return null;
  }
}