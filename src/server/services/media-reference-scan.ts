import "server-only";
import type { ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { buildWebsiteMediaSlotMappings } from "@/lib/media/existing-website-media-registry";
import type { SiteSettingsDoc } from "@/server/repositories/site-settings";
import type { UserRole } from "@/lib/auth/roles";
import { roleHasPermission } from "@/lib/auth/roles";
import { roleHasMediaPermission } from "@/lib/auth/media-permission-policy";
// roleHasMediaPermission includes media:write aliases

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
  sensitivity: "public" | "restricted";
};

export type MediaReferenceScan = {
  publicId: string;
  references: MediaReference[];
  referenceCount: number;
  scanComplete: boolean;
  scanNotes: string[];
};

type ScanOptions = { session?: ClientSession };

export async function gatherMediaReferences(publicId: string, options?: ScanOptions): Promise<MediaReferenceScan> {
  const db = await getDb();
  const session = options?.session;
  const references: MediaReference[] = [];
  const notes: string[] = [];

  const roomHits = await db
    .collection(COLLECTIONS.rooms)
    .find({ "images.publicId": publicId }, { session })
    .project({ slug: 1, status: 1 })
    .limit(50)
    .toArray();
  for (const room of roomHits) {
    references.push({
      resourceType: "room",
      resourceId: String(room.slug),
      field: "images",
      sensitivity: room.status === "PUBLISHED" ? "public" : "restricted",
    });
  }

  const eventHits = await db
    .collection(COLLECTIONS.events)
    .find({ "heroMedia.publicId": publicId }, { session })
    .project({ slug: 1, status: 1 })
    .limit(50)
    .toArray();
  for (const event of eventHits) {
    references.push({
      resourceType: "event",
      resourceId: String(event.slug),
      field: "heroMedia",
      sensitivity: event.status === "PUBLISHED" ? "public" : "restricted",
    });
  }

  const menuHits = await db
    .collection(COLLECTIONS.menuItems)
    .find({ image: publicId }, { session })
    .project({ _id: 1, published: 1 })
    .limit(50)
    .toArray();
  for (const item of menuHits) {
    references.push({
      resourceType: "menu_item",
      resourceId: String(item._id),
      field: "image",
      sensitivity: item.published ? "public" : "restricted",
    });
  }

  const settings = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).findOne({ _id: "main" }, { session });
  if (settings) {
    for (const field of SETTINGS_IMAGE_FIELDS) {
      const value = settings[field];
      if (value === publicId) {
        references.push({
          resourceType: "site_settings",
          resourceId: "main",
          field: String(field),
          sensitivity: "restricted",
        });
      }
    }
  }

  const assetDoc = await db.collection(COLLECTIONS.mediaAssets).findOne({ publicId }, { session });

  const slotHits = await db
    .collection(COLLECTIONS.websiteMediaSlotMappings)
    .find({ mediaAssetPublicId: publicId }, { session })
    .project({ slotKey: 1, page: 1, section: 1 })
    .limit(100)
    .toArray();
  for (const slot of slotHits) {
    references.push({
      resourceType: "website_slot",
      resourceId: String(slot.slotKey),
      field: `${slot.page ?? "site"}/${slot.section ?? "media"}`,
      sensitivity: "public",
    });
  }

  const draftQuery = assetDoc?.originalSourcePath
    ? {
        $or: [{ "mediaFields.publicId": publicId }, { "mediaFields.previewPath": assetDoc.originalSourcePath }],
      }
    : { "mediaFields.publicId": publicId };
  const draftHits = await db
    .collection(COLLECTIONS.websiteContentDrafts)
    .find(draftQuery, { session })
    .project({ entityKey: 1, status: 1 })
    .limit(50)
    .toArray();
  for (const draft of draftHits) {
    references.push({
      resourceType: "content_draft",
      resourceId: String(draft.entityKey),
      field: String(draft.status ?? "DRAFT"),
      sensitivity: "restricted",
    });
  }

  const revisionHits = await db
    .collection(COLLECTIONS.websiteContentRevisions)
    .find({ "mediaFields.publicId": publicId }, { session })
    .project({ entityKey: 1 })
    .limit(50)
    .toArray();
  for (const revision of revisionHits) {
    references.push({
      resourceType: "content_revision",
      resourceId: String(revision.entityKey),
      field: "mediaFields",
      sensitivity: "restricted",
    });
  }

  if (assetDoc?.originalSourcePath) {
    const hardcoded = buildWebsiteMediaSlotMappings().filter((slot) => slot.proposedPublicId === publicId);
    for (const slot of hardcoded) {
      references.push({
        resourceType: "hardcoded_content",
        resourceId: slot.contentModule,
        field: `${slot.page}/${slot.slot}`,
        sensitivity: "public",
      });
    }
  }

  if (assetDoc?.isProtected || assetDoc?.isExistingWebsiteAsset) {
    notes.push("Marked as protected original website asset.");
  }
  notes.push("Static hardcoded public paths may exist beyond database scans.");

  return {
    publicId,
    references,
    referenceCount: references.length,
    scanComplete: true,
    scanNotes: notes,
  };
}

export function filterMediaReferencesForRole(role: UserRole, references: MediaReference[]): {
  visible: MediaReference[];
  hiddenCount: number;
} {
  const visible: MediaReference[] = [];
  let hiddenCount = 0;
  for (const ref of references) {
    if (canViewReference(role, ref)) visible.push(ref);
    else hiddenCount += 1;
  }
  return { visible, hiddenCount };
}

function canViewReference(role: UserRole, ref: MediaReference): boolean {
  if (roleHasMediaPermission(role, "media:usage:read") && roleHasPermission(role, "users:manage")) return true;
  switch (ref.resourceType) {
    case "room":
      return roleHasPermission(role, "rooms:read");
    case "event":
      return roleHasPermission(role, "events:read");
    case "menu_item":
      return roleHasPermission(role, "dining:read");
    case "site_settings":
      return roleHasPermission(role, "users:manage");
    case "content_draft":
    case "content_revision":
      return roleHasPermission(role, "content:read");
    case "website_slot":
    case "hardcoded_content":
      return roleHasMediaPermission(role, "media:originals:read") || roleHasMediaPermission(role, "media:read");
    default:
      return roleHasMediaPermission(role, "media:usage:read");
  }
}