import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminDateRangeFilter } from "@/components/admin-v2/filters/admin-date-range-filter";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { MediaLibrary } from "@/components/admin-v2/modules/media/media-library-v2";
import { listMediaAssetsQuery } from "@/server/repositories/media";
import { listMediaCollections } from "@/server/repositories/media-collections";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminMediaPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 50;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const resourceType = (Array.isArray(sp.resourceType) ? sp.resourceType[0] : sp.resourceType) ?? "ALL";
  const from = (Array.isArray(sp.from) ? sp.from[0] : sp.from) ?? "";
  const to = (Array.isArray(sp.to) ? sp.to[0] : sp.to) ?? "";

  const collections = await listMediaCollections();
  const pageKey = [page, pageSize, q, resourceType, from, to].join("|");
  const { items, total, pageSize: limit } = await listMediaAssetsQuery({
    page,
    pageSize,
    q,
    resourceType: resourceType === "image" || resourceType === "video" ? resourceType : "ALL",
    from: from || undefined,
    to: to || undefined,
  });

  return (
    <AdminPage
      title="Media"
      lede="Uploads are signed on the server, sent directly to Cloudinary, then verified before they can be attached to a room, event, or homepage panel."
    >
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search public ID…"
          filters={[
            {
              name: "resourceType",
              label: "Type",
              value: resourceType || "ALL",
              options: [
                { value: "ALL", label: "All types" },
                { value: "image", label: "Images" },
                { value: "video", label: "Video" },
              ],
            },
          ]}
        />
      </Suspense>
      <Suspense fallback={null}>
        <AdminDateRangeFilter fromValue={from} toValue={to} label="Upload date" />
      </Suspense>
      <MediaLibrary
        key={pageKey}
        collections={collections.map((row) => ({ id: String(row._id), name: row.name }))}
        initial={items.map((asset) => ({
          id: String(asset._id),
          version: typeof asset.version === "number" ? asset.version : 1,
          archiveStatus: asset.archiveStatus ? String(asset.archiveStatus) : "ACTIVE",
          publicId: String(asset.publicId),
          secureUrl: String(asset.secureUrl ?? ""),
          format: asset.format ? String(asset.format) : undefined,
          bytes: typeof asset.bytes === "number" ? asset.bytes : undefined,
          width: typeof asset.width === "number" ? asset.width : undefined,
          height: typeof asset.height === "number" ? asset.height : undefined,
          resourceType: asset.resourceType ? String(asset.resourceType) : undefined,
          createdAt: asset.createdAt ? new Date(asset.createdAt as Date).toISOString() : undefined,
          originalSourcePath: asset.originalSourcePath ? String(asset.originalSourcePath) : undefined,
          isExistingWebsiteAsset: Boolean(asset.isExistingWebsiteAsset),
          isProtected: Boolean(asset.isProtected),
        }))}
      />
      <div className="mt-4">
        <Suspense fallback={null}>
          <AdminPagination page={page} pageSize={limit} total={total} />
        </Suspense>
      </div>
    </AdminPage>
  );
}