import Link from "next/link";
import { Suspense } from "react";
import { AdminPage, adminPrimaryLinkClass } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { translationLabel } from "@/lib/admin/localized";
import { listRoomsForAdminQuery } from "@/server/repositories/rooms";
import { cloudinaryImageUrl } from "@/lib/media/cloudinary";
import { RoomsListWorkspace } from "@/components/admin-v2/modules/rooms/rooms-list-workspace";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminRoomsPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 20;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const status = (Array.isArray(sp.status) ? sp.status[0] : sp.status) ?? "ALL";
  const sort = (Array.isArray(sp.sort) ? sp.sort[0] : sp.sort) as "sortOrder" | "updatedAt" | "name" | undefined;
  const dir = (Array.isArray(sp.dir) ? sp.dir[0] : sp.dir) as "asc" | "desc" | undefined;

  const { items, total, pageSize: limit, stats } = await listRoomsForAdminQuery({
    page,
    pageSize,
    q,
    status: status === "DRAFT" || status === "PUBLISHED" ? status : "ALL",
    sort: sort ?? "sortOrder",
    dir: dir ?? "asc",
  });

  const rows = items.map((room) => {
    const thumb = room.images[0]?.publicId;
    let thumbUrl: string | null = null;
    if (thumb) {
      try {
        thumbUrl = cloudinaryImageUrl(thumb, 120);
      } catch {
        thumbUrl = null;
      }
    }
    return {
      id: String(room._id),
      slug: room.slug,
      nameEn: room.name.en,
      capacity: room.capacity,
      priceDisplay: room.priceDisplay ?? null,
      currency: room.currency,
      status: room.status,
      version: room.version,
      updatedAt: room.updatedAt.toISOString(),
      translation: translationLabel(room.name),
      thumbUrl,
    };
  });

  return (
    <AdminPage
      title="Rooms"
      lede="Manage accommodation types shown on the public site. Drafts stay private until published."
      action={
        <Link href="/admin/rooms/new" className={adminPrimaryLinkClass()}>
          Add room
        </Link>
      }
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Total</p>
            <p className="text-2xl font-semibold">{total}</p>
          </AdminCardBody>
        </AdminCard>
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Published</p>
            <p className="text-2xl font-semibold">{stats.published}</p>
          </AdminCardBody>
        </AdminCard>
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Drafts</p>
            <p className="text-2xl font-semibold">{stats.drafts}</p>
          </AdminCardBody>
        </AdminCard>
      </div>

      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search slug or name…"
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: [
                { value: "ALL", label: "All statuses" },
                { value: "PUBLISHED", label: "Published" },
                { value: "DRAFT", label: "Draft" },
              ],
            },
          ]}
        />
      </Suspense>

      <RoomsListWorkspace rows={rows} />
      <div className="mt-4">
        <Suspense fallback={null}>
          <AdminPagination page={page} pageSize={limit} total={total} />
        </Suspense>
      </div>
    </AdminPage>
  );
}