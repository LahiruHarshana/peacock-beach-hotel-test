import { notFound } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { getMediaCollectionById } from "@/server/repositories/media-collections";
import { listMediaAssetsQuery } from "@/server/repositories/media";
import { MediaCollectionDetail } from "@/components/admin-v2/modules/media/media-collection-detail";

type Params = Promise<{ id: string }>;

export default async function MediaCollectionDetailPage({ params }: { params: Params }) {
  const { id } = await params;
  const collection = await getMediaCollectionById(id);
  if (!collection) notFound();
  const { items } = await listMediaAssetsQuery({ page: 1, pageSize: 48, collectionId: id });
  return (
    <AdminPage title={collection.name} lede="Collection membership is logical metadata only.">
      <MediaCollectionDetail
        collection={{
          id: String(collection._id),
          name: collection.name,
          description: collection.description,
          version: collection.version,
          protected: collection.protected,
          system: collection.system,
        }}
        assets={items.map((row) => ({
          id: String(row._id),
          publicId: String(row.publicId),
          secureUrl: row.secureUrl ? String(row.secureUrl) : undefined,
        }))}
      />
    </AdminPage>
  );
}