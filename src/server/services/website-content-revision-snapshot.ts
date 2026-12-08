import "server-only";
import { ObjectId, type ClientSession, type Filter } from "mongodb";
import type { ContentEntityKind, ContentMediaField } from "@/lib/content/cms-types";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { entityKindFromKey } from "@/lib/content/cms-permissions";
import { fetchLiveTranslationFields } from "@/server/services/website-content-live";
import { resolveMenuImage } from "@/lib/dining/resolve-menu-image";
import type { SiteSettingsDoc } from "@/server/repositories/site-settings";
import { HOME_PHOTOS } from "@/lib/content/home-photos";

function sessionOpts(session?: ClientSession) {
  return session ? { session } : undefined;
}

async function roomMediaFields(slug: string, session?: ClientSession): Promise<ContentMediaField[]> {
  const db = await getDb();
  const room = await db.collection(COLLECTIONS.rooms).findOne({ slug }, sessionOpts(session));
  if (!room) return [];
  const images = Array.isArray(room.images) ? room.images : [];
  if (images.length === 0) {
    return [
      {
        key: "fallback",
        label: "Fallback",
        previewPath: HOME_PHOTOS.seaRoom,
        renderingSource: "hardcoded",
        isProtected: true,
        importStatus: "local_only",
      },
    ];
  }
  return images.map((img: { publicId?: string; order?: number }, index: number) => ({
    key: `image-${index}`,
    label: `Gallery ${index + 1}`,
    publicId: String(img.publicId ?? ""),
    displayOrder: img.order ?? index,
    renderingSource: "database" as const,
    isProtected: false,
    importStatus: "registered" as const,
  }));
}

export async function buildEntityRevisionSnapshot(
  entityKey: string,
  session?: ClientSession,
): Promise<{ kind: ContentEntityKind; mediaFields: ContentMediaField[] } | null> {
  const kind = entityKindFromKey(entityKey);
  if (!kind) return null;
  if (kind === "room" && entityKey.startsWith("room:")) {
    const slug = entityKey.slice("room:".length);
    return { kind, mediaFields: await roomMediaFields(slug, session) };
  }
  if (kind === "event" && entityKey.startsWith("event:")) {
    const slug = entityKey.slice("event:".length);
    const db = await getDb();
    const event = await db.collection(COLLECTIONS.events).findOne({ slug }, sessionOpts(session));
    const publicId = event?.heroMedia?.publicId ? String(event.heroMedia.publicId) : null;
    return {
      kind,
      mediaFields: publicId
        ? [{ key: "hero", label: "Hero", publicId, renderingSource: "database", isProtected: false, importStatus: "registered" }]
        : [{ key: "hero", label: "Hero", previewPath: HOME_PHOTOS.terrace, renderingSource: "hardcoded", isProtected: true, importStatus: "local_only" }],
    };
  }
  if (kind === "menu_item" && entityKey.startsWith("menu:")) {
    const id = entityKey.slice("menu:".length);
    if (!ObjectId.isValid(id)) return null;
    const db = await getDb();
    const item = await db.collection(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(id) }, sessionOpts(session));
    if (!item) return null;
    const sortOrder = typeof item.sortOrder === "number" ? item.sortOrder : 0;
    const stored = typeof item.image === "string" ? item.image : null;
    const resolved = resolveMenuImage(stored, sortOrder);
  const isDb = Boolean(stored?.trim());
    return {
      kind,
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
    };
  }
  if (kind === "site_settings" && entityKey === "settings:main") {
    const db = await getDb();
    const settings = await db
      .collection<SiteSettingsDoc>(COLLECTIONS.siteSettings)
      .findOne({ _id: "main" } as Filter<SiteSettingsDoc>, sessionOpts(session));
    if (!settings) return { kind, mediaFields: [] };
    const keys = [
      "heroImagePublicId",
      "storyImagePublicId",
      "socialImagePublicId",
      "restaurantImagePublicId",
    ] as const;
    const mediaFields: ContentMediaField[] = [];
    for (const key of keys) {
      const value = settings[key];
      if (typeof value === "string" && value) {
        mediaFields.push({
          key,
          label: key,
          publicId: value,
          renderingSource: "database",
          isProtected: false,
          importStatus: "registered",
        });
      }
    }
    return { kind, mediaFields };
  }
  return null;
}

export async function fetchLiveTranslationFieldsWithSession(entityKey: string, session?: ClientSession) {
  return fetchLiveTranslationFields(entityKey, session);
}