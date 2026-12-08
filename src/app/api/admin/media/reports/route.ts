import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireMediaPermission } from "@/lib/auth/media-permissions";
import { csvEscapeCell } from "@/lib/enquiries/csv";
import { getMediaOverviewMetrics } from "@/server/services/media-dam";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    await requireMediaPermission("media:reports", req);
    const format = new URL(req.url).searchParams.get("format");
    const metrics = await getMediaOverviewMetrics();
    if (format === "csv") {
      const lines = [
        "metric,value",
        `total_assets,${metrics.totals.assets}`,
        `images,${metrics.totals.images}`,
        `videos,${metrics.totals.videos}`,
        `protected_originals,${metrics.totals.protectedOriginals}`,
        `archived,${metrics.totals.archived}`,
        `registered_bytes,${metrics.totals.registeredBytes}`,
        `duplicate_checksum_groups,${metrics.totals.duplicateChecksumGroups}`,
      ];
      const csv = lines.map((line) => {
        const [key, value] = line.split(",", 2);
        return `${csvEscapeCell(key ?? "")},${csvEscapeCell(value ?? "")}`;
      });
      return new Response(`${csv.join("\n")}\n`, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="media-reports.csv"',
          "x-request-id": requestId,
        },
      });
    }
    return jsonSuccess(metrics, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}