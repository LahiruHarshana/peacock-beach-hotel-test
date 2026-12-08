import { AdminPage } from "@/components/admin/admin-page";
import { countAssetsInCollection, listMediaCollections } from "@/server/repositories/media-collections";
import { MediaCollectionsWorkspace } from "@/components/admin-v2/modules/media/media-collections-workspace";

export default async function MediaCollectionsPage() {
  const collections = await listMediaCollections();
  const initial = await Promise.all(
    collections.map(async (row) => ({
      id: String(row._id),
      name: row.name,
      description: row.description,
      slug: row.slug,
      system: row.system,
      protected: row.protected,
      version: row.version,
      assetCount: await countAssetsInCollection(String(row._id)),
    })),
  );
  return (
    <AdminPage title="Collections" lede="Logical groupings. Assignments are metadata only; originals are never moved in Cloudinary.">
      <MediaCollectionsWorkspace initial={initial} />
    </AdminPage>
  );
}