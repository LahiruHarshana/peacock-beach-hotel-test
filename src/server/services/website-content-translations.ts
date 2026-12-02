import "server-only";
import type { Filter } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import type { SiteSettingsDoc } from "@/server/repositories/site-settings";

export type TranslationGapRow = {
  entityType: "room" | "event" | "menu_item" | "site_settings";
  entityId: string;
  entityKey: string;
  title: string;
  missingLocales: Array<"en" | "ru">;
  field: string;
};

export type TranslatableEntityRow = {
  entityKey: string;
  entityType: TranslationGapRow["entityType"];
  title: string;
  fields: Array<{
    key: string;
    en: string;
    ru: string;
    complete: boolean;
  }>;
};

function entityKeyFor(entityType: TranslationGapRow["entityType"], entityId: string) {
  if (entityType === "room") return `room:${entityId}`;
  if (entityType === "event") return `event:${entityId}`;
  if (entityType === "menu_item") return `menu:${entityId}`;
  return "settings:main";
}

function missingLocales(
  value: { en?: string; ru?: string } | undefined,
  field: string,
  entityType: TranslationGapRow["entityType"],
  entityId: string,
  title: string,
) {
  const missing: Array<"en" | "ru"> = [];
  if (!value?.en?.trim()) missing.push("en");
  if (!value?.ru?.trim()) missing.push("ru");
  if (missing.length === 0) return null;
  return {
    entityType,
    entityId,
    entityKey: entityKeyFor(entityType, entityId),
    title,
    missingLocales: missing,
    field,
  };
}

function fieldRow(key: string, value: { en?: string; ru?: string } | undefined) {
  const en = value?.en?.trim() ?? "";
  const ru = value?.ru?.trim() ?? "";
  return { key, en, ru, complete: Boolean(en && ru) };
}

export async function listTranslationGaps() {
  const db = await getDb();
  const rows: TranslationGapRow[] = [];
  const rooms = await db.collection(COLLECTIONS.rooms).find({}).project({ slug: 1, name: 1, description: 1 }).toArray();
  for (const room of rooms) {
    const title = String(room.name?.en ?? room.slug);
    for (const field of ["name", "description"] as const) {
      const gap = missingLocales(room[field], field, "room", String(room.slug), title);
      if (gap) rows.push(gap);
    }
  }
  const events = await db.collection(COLLECTIONS.events).find({}).project({ slug: 1, title: 1, description: 1 }).toArray();
  for (const event of events) {
    const title = String(event.title?.en ?? event.slug);
    for (const field of ["title", "description"] as const) {
      const gap = missingLocales(event[field], field, "event", String(event.slug), title);
      if (gap) rows.push(gap);
    }
  }
  const menu = await db.collection(COLLECTIONS.menuItems).find({}).project({ name: 1, description: 1 }).toArray();
  for (const item of menu) {
    const title = String(item.name?.en ?? item._id);
    for (const field of ["name", "description"] as const) {
      const gap = missingLocales(item[field], field, "menu_item", String(item._id), title);
      if (gap) rows.push(gap);
    }
  }
  const settings = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).findOne({ _id: "main" } as Filter<SiteSettingsDoc>);
  if (settings) {
    const title = "Website settings";
    for (const field of ["brandName", "address", "metaDescription", "aboutBody", "restaurantIntro"] as const) {
      const gap = missingLocales(settings[field], field, "site_settings", "main", title);
      if (gap) rows.push(gap);
    }
  }
  return rows;
}

export async function listTranslatableEntities() {
  const db = await getDb();
  const entities: TranslatableEntityRow[] = [];
  const rooms = await db.collection(COLLECTIONS.rooms).find({}).project({ slug: 1, name: 1, description: 1 }).toArray();
  for (const room of rooms) {
    const title = String(room.name?.en ?? room.slug);
    entities.push({
      entityKey: `room:${room.slug}`,
      entityType: "room",
      title,
      fields: [fieldRow("name", room.name), fieldRow("description", room.description)],
    });
  }
  const events = await db.collection(COLLECTIONS.events).find({}).project({ slug: 1, title: 1, description: 1 }).toArray();
  for (const event of events) {
    const title = String(event.title?.en ?? event.slug);
    entities.push({
      entityKey: `event:${event.slug}`,
      entityType: "event",
      title,
      fields: [fieldRow("title", event.title), fieldRow("description", event.description)],
    });
  }
  const menu = await db.collection(COLLECTIONS.menuItems).find({}).project({ name: 1, description: 1 }).toArray();
  for (const item of menu) {
    const title = String(item.name?.en ?? item._id);
    entities.push({
      entityKey: `menu:${String(item._id)}`,
      entityType: "menu_item",
      title,
      fields: [fieldRow("name", item.name), fieldRow("description", item.description)],
    });
  }
  const settings = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).findOne({ _id: "main" } as Filter<SiteSettingsDoc>);
  if (settings) {
    entities.push({
      entityKey: "settings:main",
      entityType: "site_settings",
      title: "Website settings",
      fields: ["brandName", "address", "metaDescription", "aboutBody", "restaurantIntro"].map((key) =>
        fieldRow(key, settings[key as keyof typeof settings] as { en?: string; ru?: string }),
      ),
    });
  }
  return entities;
}