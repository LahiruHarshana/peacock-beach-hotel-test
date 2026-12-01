import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminDateRangeFilter } from "@/components/admin-v2/filters/admin-date-range-filter";
import { EnquiryReportsWorkspace } from "@/components/admin-v2/modules/enquiries/enquiry-reports-workspace";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { roleHasPermission } from "@/lib/auth/roles";
import { loadEnquiryReports } from "@/server/queries/enquiry-reports";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminEnquiryReportsPage({ searchParams }: { searchParams: SearchParams }) {
  try {
    await requireAdminPermission("enquiries:reports");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Enquiry reports">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view enquiry reports.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  const sp = await searchParams;
  const from = (Array.isArray(sp.from) ? sp.from[0] : sp.from) ?? "";
  const to = (Array.isArray(sp.to) ? sp.to[0] : sp.to) ?? "";
  const snapshot = await loadEnquiryReports(from || undefined, to || undefined);
  const canExport = user ? roleHasPermission(user.role, "enquiries:export") : false;

  return (
    <AdminPage
      title="Enquiry reports"
      lede="Operational metrics from CRM records. Conversion rate uses the same cohort for numerator and denominator; SPAM is excluded."
    >
      <Suspense fallback={null}>
        <div className="mb-6">
          <AdminDateRangeFilter fromValue={from} toValue={to} />
        </div>
      </Suspense>
      <EnquiryReportsWorkspace snapshot={snapshot} canExport={canExport} />
    </AdminPage>
  );
}