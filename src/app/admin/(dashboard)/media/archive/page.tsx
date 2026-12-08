import { AdminPage } from "@/components/admin/admin-page";
import { listMediaAssetsQuery } from "@/server/repositories/media";
import { MediaArchiveWorkspace } from "@/components/admin-v2/modules/media/media-archive-workspace";

export default async function MediaArchivePage() {
  const { items } = await listMediaAssetsQuery({ page: 1, pageSize: 50, archiveStatus: "ARCHIVED" });
  return (
    <AdminPage title="Archive" lede="Non-destructive archival metadata. Files remain in Cloudinary; permanent deletion stays disabled.">
      <MediaArchiveWorkspace
        initial={items.map((asset) => ({
          id: String(asset._id),
          publicId: String(asset.publicId),
          secureUrl: asset.secureUrl ? String(asset.secureUrl) : undefined,
          version: typeof asset.version === "number" ? asset.version : 1,
          isProtected: Boolean(asset.isProtected),
        }))}
      />
    </AdminPage>
  );
}