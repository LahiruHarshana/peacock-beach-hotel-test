import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import type { ContentEntityKind } from "@/lib/content/cms-types";
import { entityKindFromKey } from "@/lib/content/cms-permissions";
import { buildContentStudioSnapshot } from "@/server/services/website-content-snapshot";
import { fetchLiveTranslationFields } from "@/server/services/website-content-live";

const DIRECT_EDIT_KINDS = new Set<ContentEntityKind>(["room", "event", "menu_item", "site_settings"]);

/**
 * Records an immutable snapshot after direct admin edits (rooms/events/menu/settings APIs).
 * Does not affect live content — revision list only.
 */
export async function recordDirectEditRevision(input: { entityKey: string; actorId: string; summary?: string }) {
  const kind = entityKindFromKey(input.entityKey);
  if (!kind || !DIRECT_EDIT_KINDS.has(kind)) return;
  const entities = await buildContentStudioSnapshot();
  const entity = entities.find((row) => row.entityKey === input.entityKey);
  if (!entity) return;
  const db = await getDb();
  const translationFields = await fetchLiveTranslationFields(input.entityKey);
  await db.collection(COLLECTIONS.websiteContentRevisions).insertOne({
    entityKey: input.entityKey,
    kind,
    mediaFields: entity.mediaFields,
    translationFields,
    publishedAt: new Date(),
    publishedBy: input.actorId,
    source: "direct_edit",
    note: input.summary ?? "Recorded from direct admin edit path",
  });
}