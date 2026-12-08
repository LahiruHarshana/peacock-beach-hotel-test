import "server-only";
import { roleHasPermission } from "@/lib/auth/roles";
import { requireAdminPermission, type AdminSessionUser } from "@/lib/auth/session";
import { DomainError } from "@/lib/errors/api";
import { type AnalyticsModule, roleHasAnalyticsModule } from "@/lib/auth/analytics-module-access";

export type { AnalyticsModule } from "@/lib/auth/analytics-module-access";
export { roleHasAnalyticsModule } from "@/lib/auth/analytics-module-access";

export async function requireAnalyticsModule(module: AnalyticsModule, req?: Request): Promise<AdminSessionUser> {
  const user = await requireAdminPermission("analytics:read", req);
  if (!roleHasAnalyticsModule(user.role, module)) {
    throw new DomainError("FORBIDDEN", "Analytics module access denied.", 403);
  }
  return user;
}

export async function requireReportExport(req?: Request): Promise<AdminSessionUser> {
  return requireAdminPermission("reports:export", req);
}

export async function requireSeoRead(req?: Request): Promise<AdminSessionUser> {
  return requireAdminPermission("seo:read", req);
}

export async function requireSeoAudit(req?: Request): Promise<AdminSessionUser> {
  const user = await requireAdminPermission("seo:read", req);
  if (!roleHasPermission(user.role, "seo:audit")) {
    throw new DomainError("FORBIDDEN", "SEO audit permission required.", 403);
  }
  return user;
}