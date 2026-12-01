import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { EnquiryFollowUpsWorkspace } from "@/components/admin-v2/modules/enquiries/enquiry-follow-ups-workspace";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { listFollowUpsAdmin } from "@/server/repositories/enquiry-follow-ups";
import { mapFollowUpListItem } from "@/server/queries/enquiry-follow-ups-admin";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminEnquiryFollowUpsPage({ searchParams }: { searchParams: SearchParams }) {
  try {
    await requireAdminPermission("enquiries:follow-ups");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Follow-ups">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view follow-ups.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 30;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const bucket = (Array.isArray(sp.bucket) ? sp.bucket[0] : sp.bucket) ?? "ALL";
  const assigned = (Array.isArray(sp.assigned) ? sp.assigned[0] : sp.assigned) === "ME" ? "ME" : "ALL";

  const result = await listFollowUpsAdmin({
    page,
    pageSize,
    q,
    bucket: bucket as never,
    assigned,
    actorId: user?.id,
  });

  const items = result.items.map(mapFollowUpListItem);

  return (
    <AdminPage title="Follow-ups" lede="Scheduled guest follow-ups across all enquiries.">
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search follow-up title…"
          filters={[
            {
              name: "bucket",
              label: "Bucket",
              value: bucket,
              options: [
                { value: "ALL", label: "All" },
                { value: "TODAY", label: "Today" },
                { value: "UPCOMING", label: "Upcoming" },
                { value: "OVERDUE", label: "Overdue" },
                { value: "COMPLETED", label: "Completed" },
              ],
            },
            {
              name: "assigned",
              label: "Assignment",
              value: assigned,
              options: [
                { value: "ALL", label: "All staff" },
                { value: "ME", label: "Assigned to me" },
              ],
            },
          ]}
        />
      </Suspense>
      <EnquiryFollowUpsWorkspace items={items} />
      <div className="mt-4">
        <Suspense fallback={null}>
          <AdminPagination page={page} pageSize={result.pageSize} total={result.total} />
        </Suspense>
      </div>
    </AdminPage>
  );
}