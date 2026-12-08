import "server-only";
import type { ClientSession } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import type { ContentEntityKind } from "@/lib/content/cms-types";
import { entityKindFromKey } from "@/lib/content/cms-permissions";
import {
  buildEntityRevisionSnapshot,
  fetchLiveTranslationFieldsWithSession,
} from "@/server/services/website-content-revision-snapshot";

const DIRECT_EDIT_KINDS = new Set<ContentEntityKind>(["room", "event", "menu_item", "site_settings"]);

/**
 * Records an immutable snapshot after direct admin edits (rooms/events/menu/settings APIs).
 * Does not affect live content — revision list only.
 */
export async function recordDirectEditRevision(
  input: { entityKey: string; actorId: string; summary?: string },
  session?: ClientSession,
) {
  const kind = entityKindFromKey(input.entityKey);
  if (!kind || !DIRECT_EDIT_KINDS.has(kind)) return;
  const snapshot = await buildEntityRevisionSnapshot(input.entityKey, session);
  if (!snapshot) return;
  const db = await getDb();
  const translationFields = await fetchLiveTranslationFieldsWithSession(input.entityKey, session);
  const opts = session ? { session } : undefined;
  await db.collection(COLLECTIONS.websiteContentRevisions).insertOne(
    {
      entityKey: input.entityKey,
      kind: snapshot.kind,
      mediaFields: snapshot.mediaFields,
      translationFields,
      publishedAt: new Date(),
      publishedBy: input.actorId,
      source: "direct_edit",
      note: input.summary ?? "Recorded from direct admin edit path",
    },
    opts,
  );
}