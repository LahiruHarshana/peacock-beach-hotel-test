import { getRequestId, jsonSuccess, mapThrownError } from "@/lib/errors/api";
import { requireAdminPermission } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";
import { REPORT_CATALOG } from "@/server/services/analytics/reports-catalog";

export async function GET(req: Request) {
  const requestId = getRequestId();
  try {
    const user = await requireAdminPermission("analytics:read", req);
    const reports = REPORT_CATALOG.filter(
      (entry) =>
        roleHasPermission(user.role, entry.permission) &&
        roleHasAnalyticsModule(user.role, reportPermissionToModule(entry.permission)),
    );
    return jsonSuccess({ reports, generatedAt: new Date().toISOString() }, requestId);
  } catch (error) {
    return mapThrownError(error, requestId);
  }
}

function reportPermissionToModule(permission: string) {
  switch (permission) {
    case "analytics:executive":
      return "executive" as const;
    case "analytics:enquiries":
      return "enquiries" as const;
    case "analytics:restaurant":
      return "restaurant" as const;
    case "analytics:content":
      return "content" as const;
    case "analytics:media":
      return "media" as const;
    case "analytics:security":
      return "security" as const;
    default:
      return "executive" as const;
  }
}