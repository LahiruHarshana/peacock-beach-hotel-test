import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import type { SiteSettingsDoc } from "@/server/repositories/site-settings";
import type { ClientSession, Filter } from "mongodb";

export type LiveTranslationFields = Record<string, { en?: string; ru?: string }>;

const SETTINGS_TEXT_KEYS: Array<keyof SiteSettingsDoc> = [
  "brandName",
  "address",
  "metaDescription",
  "aboutBody",
  "restaurantIntro",
];

export async function fetchLiveTranslationFields(
  entityKey: string,
  session?: ClientSession,
): Promise<LiveTranslationFields> {
  const db = await getDb();
  const opts = session ? { session } : undefined;
  if (entityKey.startsWith("room:")) {
    const slug = entityKey.slice("room:".length);
    const room = await db.collection(COLLECTIONS.rooms).findOne({ slug }, opts);
    if (!room) return {};
    return {
      name: { en: room.name?.en ?? "", ru: room.name?.ru ?? "" },
      description: { en: room.description?.en ?? "", ru: room.description?.ru ?? "" },
    };
  }
  if (entityKey.startsWith("event:")) {
    const slug = entityKey.slice("event:".length);
    const event = await db.collection(COLLECTIONS.events).findOne({ slug }, opts);
    if (!event) return {};
    return {
      title: { en: event.title?.en ?? "", ru: event.title?.ru ?? "" },
      description: { en: event.description?.en ?? "", ru: event.description?.ru ?? "" },
    };
  }
  if (entityKey.startsWith("menu:")) {
    const id = entityKey.slice("menu:".length);
    if (!ObjectId.isValid(id)) return {};
    const item = await db.collection(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(id) }, opts);
    if (!item) return {};
    return {
      name: { en: item.name?.en ?? "", ru: item.name?.ru ?? "" },
      description: { en: item.description?.en ?? "", ru: item.description?.ru ?? "" },
    };
  }
  if (entityKey === "settings:main") {
    const settings = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).findOne({ _id: "main" } as Filter<SiteSettingsDoc>, opts);
    if (!settings) return {};
    const out: LiveTranslationFields = {};
    for (const key of SETTINGS_TEXT_KEYS) {
      const value = settings[key];
      if (value && typeof value === "object" && ("en" in value || "ru" in value)) {
        out[String(key)] = { en: (value as { en?: string }).en ?? "", ru: (value as { ru?: string }).ru ?? "" };
      }
    }
    return out;
  }
  return {};
}

export async function fetchLiveEntityVersion(entityKey: string): Promise<number | null> {
  const db = await getDb();
  if (entityKey.startsWith("room:")) {
    const slug = entityKey.slice("room:".length);
    const room = await db.collection(COLLECTIONS.rooms).findOne({ slug }, { projection: { version: 1 } });
    return typeof room?.version === "number" ? room.version : null;
  }
  if (entityKey.startsWith("event:")) {
    const slug = entityKey.slice("event:".length);
    const event = await db.collection(COLLECTIONS.events).findOne({ slug }, { projection: { version: 1 } });
    return typeof event?.version === "number" ? event.version : null;
  }
  if (entityKey.startsWith("menu:")) {
    const id = entityKey.slice("menu:".length);
    if (!ObjectId.isValid(id)) return null;
    const item = await db.collection(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(id) }, { projection: { version: 1 } });
    return typeof item?.version === "number" ? item.version : null;
  }
  if (entityKey === "settings:main") {
    const settings = await db
      .collection<SiteSettingsDoc>(COLLECTIONS.siteSettings)
      .findOne({ _id: "main" } as Filter<SiteSettingsDoc>, { projection: { version: 1 } });
    return typeof settings?.version === "number" ? settings.version : null;
  }
  return null;
}