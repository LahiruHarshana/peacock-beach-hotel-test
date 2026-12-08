import type { MetadataRoute } from "next";
import { getEnv } from "@/lib/env";
import {
  pushLocalizedEntityPaths,
  pushLocalizedStaticPaths,
} from "@/lib/seo/sitemap-alternates";
import { listPublishedEvents } from "@/server/repositories/events";
import { listPublishedRooms } from "@/server/repositories/rooms";

const INDEXABLE_STATIC_PATHS = ["", "/rooms", "/restaurant", "/restaurant/menu", "/contact"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const appUrl = getEnv().APP_URL;
  const entries: MetadataRoute.Sitemap = [];

  pushLocalizedStaticPaths(appUrl, entries, INDEXABLE_STATIC_PATHS);

  try {
    const [rooms, events] = await Promise.all([listPublishedRooms(), listPublishedEvents()]);
    for (const room of rooms) {
      pushLocalizedEntityPaths(appUrl, entries, `/rooms/${room.slug}`);
    }
    for (const event of events) {
      pushLocalizedEntityPaths(appUrl, entries, `/events/${event.slug}`);
    }
  } catch {
    // Sitemap still returns static routes if database is unavailable during build.
  }

  return entries;
}