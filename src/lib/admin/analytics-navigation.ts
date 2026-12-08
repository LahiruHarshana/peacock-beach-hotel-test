import type { UserRole } from "@/lib/auth/roles";
import { roleHasPermission } from "@/lib/auth/roles";
import { roleHasAnalyticsModule } from "@/lib/auth/analytics-permissions";

export function analyticsNavHrefsForRole(role: UserRole): string[] {
  const hrefs: string[] = [];
  if (roleHasAnalyticsModule(role, "executive")) {
    hrefs.push("/admin/analytics");
  }
  if (roleHasAnalyticsModule(role, "enquiries")) hrefs.push("/admin/analytics/enquiries");
  if (roleHasAnalyticsModule(role, "restaurant")) hrefs.push("/admin/analytics/restaurant");
  if (roleHasAnalyticsModule(role, "content")) hrefs.push("/admin/analytics/content");
  if (roleHasAnalyticsModule(role, "media")) hrefs.push("/admin/analytics/media");
  if (roleHasAnalyticsModule(role, "website")) hrefs.push("/admin/analytics/website");
  if (roleHasAnalyticsModule(role, "security")) hrefs.push("/admin/analytics/security");
  if (roleHasPermission(role, "analytics:read") || roleHasPermission(role, "reports:export")) {
    hrefs.push("/admin/reports");
  }
  if (roleHasPermission(role, "seo:read")) {
    hrefs.push("/admin/seo");
  }
  return hrefs;
}