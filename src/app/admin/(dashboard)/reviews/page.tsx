import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { ReviewsInbox } from "@/components/admin-v2/modules/reviews/reviews-inbox";
import { listReviewsForAdmin } from "@/server/repositories/reviews";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminReviewsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 20;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const statusRaw = (Array.isArray(sp.status) ? sp.status[0] : sp.status) ?? "PENDING";
  const status =
    statusRaw === "APPROVED" || statusRaw === "REJECTED" || statusRaw === "ALL" ? statusRaw : "PENDING";

  const { items, total, pageSize: limit } = await listReviewsForAdmin({
    page,
    pageSize,
    q,
    status,
  });

  const rows = items.map((review) => ({
    id: String(review._id),
    authorDisplayName: review.authorDisplayName,
    text: review.text,
    locale: review.locale,
    rating: review.rating,
    status: review.moderationStatus,
    createdAt: review.createdAt.toISOString(),
    version: review.version,
  }));

  return (
    <AdminPage
      title="Guest reviews"
      lede="Moderate submissions before they appear on the public reviews page."
    >
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search author or text…"
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: [
                { value: "PENDING", label: "Pending" },
                { value: "APPROVED", label: "Approved" },
                { value: "REJECTED", label: "Rejected" },
                { value: "ALL", label: "All" },
              ],
            },
          ]}
        />
      </Suspense>
      <ReviewsInbox items={rows} />
      <div className="mt-4">
        <Suspense fallback={null}>
          <AdminPagination page={page} pageSize={limit} total={total} />
        </Suspense>
      </div>
    </AdminPage>
  );
}