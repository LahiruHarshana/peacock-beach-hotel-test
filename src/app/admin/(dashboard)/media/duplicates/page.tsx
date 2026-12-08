import { AdminPage } from "@/components/admin/admin-page";
import { findDuplicateChecksumGroups } from "@/server/services/media-dam";
import { MediaDuplicatesWorkspace } from "@/components/admin-v2/modules/media/media-duplicates-workspace";

export default async function MediaDuplicatesPage() {
  const groups = await findDuplicateChecksumGroups(20);
  return (
    <AdminPage title="Duplicate review" lede="Exact SHA-256 matches only. Automatic merge and deletion remain disabled.">
      <MediaDuplicatesWorkspace
        initial={groups.map((group) => ({
          checksum: group.checksum,
          assets: group.assets.map((asset) => ({
            id: asset._id ? String(asset._id) : undefined,
            publicId: String(asset.publicId),
            secureUrl: asset.secureUrl ? String(asset.secureUrl) : undefined,
            checksum: asset.checksum ? String(asset.checksum) : undefined,
            bytes: typeof asset.bytes === "number" ? asset.bytes : undefined,
            width: typeof asset.width === "number" ? asset.width : undefined,
            height: typeof asset.height === "number" ? asset.height : undefined,
            isProtected: Boolean(asset.isProtected),
            originalFileName: asset.originalFileName ? String(asset.originalFileName) : undefined,
          })),
        }))}
      />
    </AdminPage>
  );
}