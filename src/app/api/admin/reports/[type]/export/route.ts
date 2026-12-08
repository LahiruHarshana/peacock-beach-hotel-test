import { getRequestId, mapThrownError } from "@/lib/errors/api";
import { requireReportExport } from "@/lib/auth/analytics-permissions";
import { parseAnalyticsRange } from "@/lib/analytics/query";
import { exportReportCsv } from "@/server/services/analytics/report-export";

export async function GET(req: Request, ctx: { params: Promise<{ type: string }> }) {
  const requestId = getRequestId();
  try {
    const user = await requireReportExport(req);
    const { type } = await ctx.params;
    const range = parseAnalyticsRange(new URL(req.url).searchParams);
    const exported = await exportReportCsv({
      reportId: type,
      role: user.role,
      range,
      actorId: user.id,
      requestId,
    });
    return new Response(exported.body, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${exported.filename}"`,
        "x-request-id": requestId,
      },
    });
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}