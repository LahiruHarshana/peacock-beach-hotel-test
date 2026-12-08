import "server-only";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";

function localePairIncomplete(name: { en?: string; ru?: string }, description?: { en?: string; ru?: string }) {
  const fields = [name.en, name.ru, description?.en, description?.ru].map((v) => v?.trim() ?? "");
  return fields.some((v) => v.length === 0);
}

export async function loadContentAnalytics() {
  const db = await getDb();
  const [roomsPublished, roomsDraft, eventsPublished, eventsDraft, menuPublished] = await Promise.all([
    db.collection(COLLECTIONS.rooms).countDocuments({ status: "PUBLISHED" }),
    db.collection(COLLECTIONS.rooms).countDocuments({ status: { $ne: "PUBLISHED" } }),
    db.collection(COLLECTIONS.events).countDocuments({ status: "PUBLISHED" }),
    db.collection(COLLECTIONS.events).countDocuments({ status: "DRAFT" }),
    db.collection(COLLECTIONS.menuItems).countDocuments({ status: "PUBLISHED" }),
  ]);

  const draftStatuses = await db
    .collection(COLLECTIONS.websiteContentDrafts)
    .aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }])
    .toArray();

  const rooms = await db.collection(COLLECTIONS.rooms).find({}).project({ name: 1, description: 1 }).toArray();
  const events = await db.collection(COLLECTIONS.events).find({}).project({ title: 1, description: 1 }).toArray();
  const missingTranslations =
    rooms.filter((r) =>
      localePairIncomplete(r.name as { en: string; ru: string }, r.description as { en: string; ru: string }),
    ).length +
    events.filter((e) =>
      localePairIncomplete(e.title as { en: string; ru: string }, e.description as { en: string; ru: string }),
    ).length;

  return {
    published: {
      rooms: roomsPublished,
      events: eventsPublished,
      menuItems: menuPublished,
    },
    drafts: {
      rooms: roomsDraft,
      events: eventsDraft,
      websiteContentByStatus: draftStatuses.map((row) => ({ status: String(row._id), count: row.count })),
    },
    missingTranslationFields: missingTranslations,
    notes: ["Publishing statistics reflect database status, not website visitor engagement."],
  };
}