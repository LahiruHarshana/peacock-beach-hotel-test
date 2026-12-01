import { getRequestId, jsonSuccess, mapThrownError, DomainError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { csvEscapeCell } from "@/lib/enquiries/csv";
import { loadEnquiryReports } from "@/server/queries/enquiry-reports";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("enquiries:reports", req);
    const url = new URL(req.url);
    const from = url.searchParams.get("from") ?? undefined;
    const to = url.searchParams.get("to") ?? undefined;
    const format = url.searchParams.get("format");

    const snapshot = await loadEnquiryReports(from, to);

    if (format === "csv") {
      const { roleHasPermission } = await import("@/lib/auth/roles");
      if (!roleHasPermission(user.role, "enquiries:export")) {
        throw new DomainError("FORBIDDEN", "Export permission required.", 403);
      }
      const lines = [
        "metric,value",
        `total_non_spam,${snapshot.totalNonSpam}`,
        `converted,${snapshot.converted}`,
        `conversion_rate,${snapshot.conversionRate ?? ""}`,
        "",
        "status,count",
        ...snapshot.byStatus.map((row) => `${csvEscapeCell(row.status)},${row.count}`),
      ];
      return new Response(lines.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="enquiry-reports.csv"',
          "x-request-id": requestId,
        },
      });
    }

    if (from && !/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      throw new DomainError("VALIDATION_ERROR", "Invalid from date.", 400);
    }
    if (to && !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      throw new DomainError("VALIDATION_ERROR", "Invalid to date.", 400);
    }

    return jsonSuccess(snapshot, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}