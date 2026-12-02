import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { buildWebsiteMediaSlotMappings } from "@/lib/media/existing-website-media-registry";
import type { SiteSettingsDoc } from "@/server/repositories/site-settings";

const SETTINGS_IMAGE_FIELDS: Array<keyof SiteSettingsDoc> = [
  "heroImagePublicId",
  "storyImagePublicId",
  "socialImagePublicId",
  "restaurantImagePublicId",
  "galleryRoomsImagePublicId",
  "galleryRestaurantImagePublicId",
  "galleryEventsImagePublicId",
  "galleryAboutImagePublicId",
  "reviewsImagePublicId",
  "closerImagePublicId",
];

export type MediaReference = {
  resourceType: string;
  resourceId: string;
  field: string;
};

export type MediaUsageReport = {
  publicId: string;
  referenceCount: number;
  references: MediaReference[];
  scanComplete: boolean;
  scanNotes: string[];
  deletionEligible: boolean;
  blockReason?: string;
};

export async function inspectMediaUsage(publicId: string): Promise<MediaUsageReport> {
  const db = await getDb();
  const references: MediaReference[] = [];
  const notes: string[] = [];

  const roomHits = await db
    .collection(COLLECTIONS.rooms)
    .find({ "images.publicId": publicId })
    .project({ slug: 1 })
    .limit(50)
    .toArray();
  for (const room of roomHits) {
    references.push({ resourceType: "room", resourceId: String(room.slug), field: "images" });
  }

  const eventHits = await db
    .collection(COLLECTIONS.events)
    .find({ "heroMedia.publicId": publicId })
    .project({ slug: 1 })
    .limit(50)
    .toArray();
  for (const event of eventHits) {
    references.push({ resourceType: "event", resourceId: String(event.slug), field: "heroMedia" });
  }

  const menuHits = await db
    .collection(COLLECTIONS.menuItems)
    .find({ image: publicId })
    .project({ "name.en": 1 })
    .limit(50)
    .toArray();
  for (const item of menuHits) {
    references.push({ resourceType: "menu_item", resourceId: String(item._id), field: "image" });
  }

  const settings = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).findOne({ _id: "main" });
  if (settings) {
    for (const field of SETTINGS_IMAGE_FIELDS) {
      const value = settings[field];
      if (value === publicId) {
        references.push({ resourceType: "site_settings", resourceId: "main", field: String(field) });
      }
    }
  }

  const assetDoc = await db.collection(COLLECTIONS.mediaAssets).findOne({ publicId });

  const slotHits = await db
    .collection(COLLECTIONS.websiteMediaSlotMappings)
    .find({ mediaAssetPublicId: publicId })
    .project({ slotKey: 1, page: 1, section: 1 })
    .limit(100)
    .toArray();
  for (const slot of slotHits) {
    references.push({
      resourceType: "website_slot",
      resourceId: String(slot.slotKey),
      field: `${slot.page ?? "site"}/${slot.section ?? "media"}`,
    });
  }

  const draftQuery = assetDoc?.originalSourcePath
    ? {
        $or: [{ "mediaFields.publicId": publicId }, { "mediaFields.previewPath": assetDoc.originalSourcePath }],
      }
    : { "mediaFields.publicId": publicId };
  const draftHits = await db
    .collection(COLLECTIONS.websiteContentDrafts)
    .find(draftQuery)
    .project({ entityKey: 1, status: 1 })
    .limit(50)
    .toArray();
  for (const draft of draftHits) {
    references.push({
      resourceType: "content_draft",
      resourceId: String(draft.entityKey),
      field: String(draft.status ?? "DRAFT"),
    });
  }
  if (assetDoc?.isProtected || assetDoc?.isExistingWebsiteAsset) {
    notes.push("Marked as protected original website asset.");
  }
  if (assetDoc?.originalSourcePath) {
    const hardcoded = buildWebsiteMediaSlotMappings().filter((slot) => slot.proposedPublicId === publicId);
    for (const slot of hardcoded) {
      references.push({
        resourceType: "hardcoded_content",
        resourceId: slot.contentModule,
        field: `${slot.page}/${slot.slot}`,
      });
    }
  }

  notes.push("Hardcoded public paths remain the live rendering source until an approved CMS cutover.");
  const referenceCount = references.length;
  const scanComplete = Boolean(assetDoc?.isProtected) || slotHits.length > 0 || referenceCount > 0;
  let deletionEligible = scanComplete && referenceCount === 0;
  let blockReason: string | undefined;
  if (assetDoc?.isProtected || assetDoc?.isExistingWebsiteAsset) {
    deletionEligible = false;
    blockReason = "Original website asset — protected from deletion.";
  } else if (referenceCount > 0) {
    blockReason = `Asset is referenced in ${referenceCount} known location(s).`;
    deletionEligible = false;
  } else if (!scanComplete) {
    blockReason = "Reference scan does not cover static or external content; permanent deletion is disabled.";
    deletionEligible = false;
  }

  return {
    publicId,
    referenceCount,
    references,
    scanComplete,
    scanNotes: notes,
    deletionEligible,
    blockReason,
  };
}