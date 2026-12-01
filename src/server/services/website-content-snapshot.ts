import "server-only";
import { resolveMenuImage } from "@/lib/dining/resolve-menu-image";
import { HOME_PHOTOS } from "@/lib/content/home-photos";
import type {
  ContentEntityKind,
  ContentEntityView,
  ContentMediaField,
  ContentStudioSectionId,
} from "@/lib/content/cms-types";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { buildWebsiteMediaSlotMappings } from "@/lib/media/existing-website-media-registry";
import { cloudinaryImageUrl } from "@/lib/media/cloudinary";
import { canDisplayPublicId } from "@/lib/media/policy";
import type { SiteSettingsDoc } from "@/server/repositories/site-settings";

const MODULE_SECTIONS: Record<string, ContentStudioSectionId[]> = {
  "home-photos": ["homepage"],
  "room-highlight-photos": ["homepage", "rooms"],
  "site-images": ["homepage", "about", "restaurant", "events", "contact"],
  "girl-photos": ["homepage", "about", "rooms", "restaurant", "reviews", "contact"],
  "food-photos": ["restaurant"],
  "public/rooms": ["rooms"],
  "typography-mask-hero": ["homepage"],
};

const SETTINGS_FIELDS: Array<{ key: keyof SiteSettingsDoc; label: string }> = [
  { key: "heroImagePublicId", label: "Hero panel" },
  { key: "storyImagePublicId", label: "Story panel" },
  { key: "socialImagePublicId", label: "Social / OG image" },
  { key: "restaurantImagePublicId", label: "Restaurant panel" },
  { key: "galleryRoomsImagePublicId", label: "Gallery — rooms" },
  { key: "galleryRestaurantImagePublicId", label: "Gallery — restaurant" },
  { key: "galleryEventsImagePublicId", label: "Gallery — events" },
  { key: "galleryAboutImagePublicId", label: "Gallery — about" },
  { key: "reviewsImagePublicId", label: "Reviews panel" },
  { key: "closerImagePublicId", label: "Closer panel" },
];

function slotSections(contentModule: string, page: string): ContentStudioSectionId[] {
  const mapped = MODULE_SECTIONS[contentModule];
  if (mapped) return mapped;
  if (page.includes("restaurant")) return ["restaurant"];
  if (page.includes("rooms")) return ["rooms"];
  return ["homepage"];
}

async function importStatusForPath(publicPath: string, publicId?: string) {
  const db = await getDb();
  const doc = await db.collection(COLLECTIONS.mediaAssets).findOne({
    $or: [{ originalSourcePath: publicPath }, ...(publicId ? [{ publicId }] : [])],
  });
  if (doc?.secureUrl) return "registered" as const;
  return "local_only" as const;
}

function staticEntities(): ContentEntityView[] {
  const mappings = buildWebsiteMediaSlotMappings();
  return mappings.map((slot) => {
    const sections = slotSections(slot.contentModule, slot.page);
    const primary = sections[0] ?? "homepage";
    const field: ContentMediaField = {
      key: slot.slotKey,
      label: `${slot.contentModule}.${slot.slot}`,
      previewPath: slot.publicPath,
      publicId: slot.proposedPublicId,
      displayOrder: slot.displayOrder,
      renderingSource: "hardcoded",
      isProtected: true,
      importStatus: "pending",
    };
    return {
      entityKey: `static:${slot.slotKey}`,
      kind: "static_slot" as ContentEntityKind,
      sectionId: primary,
      title: slot.section,
      subtitle: slot.publicPath,
      mediaFields: [field],
      locale: slot.locale,
      liveStatus: "code_managed",
    };
  });
}

export async function hydrateStaticImportStatus(entities: ContentEntityView[]) {
  for (const entity of entities) {
    for (const field of entity.mediaFields) {
      if (field.previewPath) {
        field.importStatus = await importStatusForPath(field.previewPath, field.publicId ?? undefined);
      }
      if (field.publicId && canDisplayPublicId(field.publicId)) {
        try {
          field.secureUrl = cloudinaryImageUrl(field.publicId, 600);
        } catch {
          field.secureUrl = null;
        }
      }
    }
  }
  return entities;
}

export async function buildContentStudioSnapshot(sectionId?: ContentStudioSectionId) {
  const db = await getDb();
  const entities: ContentEntityView[] = [...staticEntities()];

  const rooms = await db.collection(COLLECTIONS.rooms).find({}).project({ slug: 1, status: 1, images: 1, name: 1 }).toArray();
  for (const room of rooms) {
    const images = Array.isArray(room.images) ? room.images : [];
    const fields: ContentMediaField[] =
      images.length > 0
        ? images.map((img: { publicId?: string; order?: number }, index: number) => ({
            key: `image-${index}`,
            label: `Gallery ${index + 1}`,
            publicId: String(img.publicId ?? ""),
            displayOrder: img.order ?? index,
            renderingSource: "database" as const,
            isProtected: false,
            importStatus: "registered" as const,
            secureUrl: canDisplayPublicId(String(img.publicId ?? ""))
              ? cloudinaryImageUrl(String(img.publicId), 600)
              : null,
          }))
        : [
            {
              key: "fallback",
              label: "Public fallback (hardcoded)",
              previewPath: HOME_PHOTOS.seaRoom,
              renderingSource: "hardcoded" as const,
              isProtected: true,
              importStatus: "local_only" as const,
            },
          ];
    entities.push({
      entityKey: `room:${room.slug}`,
      kind: "room",
      sectionId: "rooms",
      title: String(room.name?.en ?? room.slug),
      subtitle: String(room.slug),
      mediaFields: fields,
      locale: "all",
      liveStatus: String(room.status ?? "DRAFT"),
    });
  }

  const events = await db.collection(COLLECTIONS.events).find({}).project({ slug: 1, status: 1, heroMedia: 1, title: 1 }).toArray();
  for (const event of events) {
    const publicId = event.heroMedia?.publicId ? String(event.heroMedia.publicId) : null;
    entities.push({
      entityKey: `event:${event.slug}`,
      kind: "event",
      sectionId: "events",
      title: String(event.title?.en ?? event.slug),
      subtitle: String(event.slug),
      mediaFields: [
        publicId
          ? {
              key: "hero",
              label: "Hero",
              publicId,
              renderingSource: "database",
              isProtected: false,
              importStatus: "registered",
              secureUrl: canDisplayPublicId(publicId) ? cloudinaryImageUrl(publicId, 600) : null,
            }
          : {
              key: "hero",
              label: "Hero (static site photography when unset)",
              renderingSource: "hardcoded",
              isProtected: true,
              importStatus: "local_only",
              previewPath: HOME_PHOTOS.terrace,
            },
      ],
      locale: "all",
      liveStatus: String(event.status ?? "DRAFT"),
    });
  }

  const menuItems = await db
    .collection(COLLECTIONS.menuItems)
    .find({})
    .project({ name: 1, image: 1, sortOrder: 1, published: 1 })
    .toArray();
  for (const item of menuItems) {
    const sortOrder = typeof item.sortOrder === "number" ? item.sortOrder : 0;
    const stored = typeof item.image === "string" ? item.image : null;
    const resolved = resolveMenuImage(stored, sortOrder);
    const isDb = Boolean(stored?.trim());
    entities.push({
      entityKey: `menu:${String(item._id)}`,
      kind: "menu_item",
      sectionId: "restaurant",
      title: String(item.name?.en ?? "Menu item"),
      mediaFields: [
        {
          key: "card",
          label: "Menu card image",
          previewPath: resolved.startsWith("http") ? undefined : resolved,
          publicId: isDb && stored && !stored.startsWith("/") ? stored : null,
          renderingSource: isDb ? "database" : "hardcoded",
          isProtected: !isDb,
          importStatus: isDb ? "registered" : "local_only",
        },
      ],
      locale: "all",
      liveStatus: item.published ? "PUBLISHED" : "DRAFT",
    });
  }

  const settings = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).findOne({ _id: "main" });
  if (settings) {
    const fields: ContentMediaField[] = [];
    for (const meta of SETTINGS_FIELDS) {
      const value = settings[meta.key];
      if (typeof value !== "string" || !value) continue;
      fields.push({
        key: String(meta.key),
        label: meta.label,
        publicId: value,
        renderingSource: "database",
        isProtected: false,
        importStatus: "registered",
        secureUrl: canDisplayPublicId(value) ? cloudinaryImageUrl(value, 600) : null,
      });
    }
    entities.push({
      entityKey: "settings:main",
      kind: "site_settings",
      sectionId: "settings",
      title: "Website settings imagery",
      mediaFields: fields.length
        ? fields
        : [
            {
              key: "note",
              label: "No Cloudinary panels selected — public site uses hardcoded photography",
              renderingSource: "hardcoded",
              isProtected: true,
              importStatus: "local_only",
            },
          ],
      locale: "all",
      liveStatus: `v${settings.version}`,
    });
  }

  await hydrateStaticImportStatus(entities);

  if (!sectionId) return entities;
  return entities.filter((entity) => {
    if (entity.kind !== "static_slot") return entity.sectionId === sectionId;
    const slotKey = entity.entityKey.replace(/^static:/, "");
    const slot = buildWebsiteMediaSlotMappings().find((s) => s.slotKey === slotKey);
    if (!slot) return entity.sectionId === sectionId;
    return slotSections(slot.contentModule, slot.page).includes(sectionId);
  });
}