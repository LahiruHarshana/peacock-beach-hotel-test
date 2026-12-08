import { notFound } from "next/navigation";
import { AdminPage } from "@/components/admin/admin-page";
import { MediaAssetDetail } from "@/components/admin-v2/modules/media/media-asset-detail";
import { getMediaAssetByKey } from "@/server/repositories/media";
import { inspectMediaUsage } from "@/server/services/media-usage";

type Params = Promise<{ id: string }>;

export default async function MediaAssetPage({ params }: { params: Params }) {
  const { id } = await params;
  let asset;
  try {
    asset = await getMediaAssetByKey(decodeURIComponent(id));
  } catch {
    notFound();
  }
  const usage = await inspectMediaUsage(String(asset.publicId));
  const initial = {
    id: String(asset._id),
    publicId: String(asset.publicId),
    secureUrl: asset.secureUrl ? String(asset.secureUrl) : undefined,
    format: asset.format ? String(asset.format) : undefined,
    bytes: typeof asset.bytes === "number" ? asset.bytes : undefined,
    width: typeof asset.width === "number" ? asset.width : undefined,
    height: typeof asset.height === "number" ? asset.height : undefined,
    resourceType: asset.resourceType ? String(asset.resourceType) : undefined,
    originalSourcePath: asset.originalSourcePath ? String(asset.originalSourcePath) : undefined,
    originalFileName: asset.originalFileName ? String(asset.originalFileName) : undefined,
    displayName: asset.displayName ? String(asset.displayName) : undefined,
    description: asset.description ? String(asset.description) : undefined,
    tags: Array.isArray(asset.tags) ? asset.tags.map(String) : undefined,
    collectionIds: Array.isArray(asset.collectionIds) ? asset.collectionIds.map(String) : undefined,
    altText: asset.altText as { en?: string; ru?: string } | undefined,
    checksum: asset.checksum ? String(asset.checksum) : undefined,
    isProtected: Boolean(asset.isProtected),
    isExistingWebsiteAsset: Boolean(asset.isExistingWebsiteAsset),
    archiveStatus: asset.archiveStatus ? String(asset.archiveStatus) : "ACTIVE",
    version: typeof asset.version === "number" ? asset.version : 1,
    createdAt: asset.createdAt ? new Date(asset.createdAt as Date).toISOString() : undefined,
    updatedAt: asset.updatedAt ? new Date(asset.updatedAt as Date).toISOString() : undefined,
  };

  return (
    <AdminPage title={initial.displayName || initial.publicId} lede="Asset detail, metadata, and reference inspection.">
      <MediaAssetDetail
        initial={initial}
        usage={{
          referenceCount: usage.referenceCount,
          scanComplete: usage.scanComplete,
          scanNotes: usage.scanNotes,
          references: usage.references.map((ref) => ({
            resourceType: ref.resourceType,
            resourceId: ref.resourceId,
            field: ref.field,
          })),
        }}
      />
    </AdminPage>
  );
}