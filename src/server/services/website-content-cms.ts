import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type { ContentMediaField, WebsiteContentDraftDoc, WebsiteContentDraftStatus } from "@/lib/content/cms-types";
import { buildContentStudioSnapshot } from "@/server/services/website-content-snapshot";
import { writeAuditLog } from "@/server/audit/write-audit-log";

export async function listContentDrafts(entityKey?: string) {
  const db = await getDb();
  const filter = entityKey ? { entityKey } : {};
  return db
    .collection<WebsiteContentDraftDoc>(COLLECTIONS.websiteContentDrafts)
    .find(filter)
    .sort({ updatedAt: -1 })
    .limit(100)
    .toArray();
}

export async function getContentDraft(id: string) {
  const db = await getDb();
  if (!ObjectId.isValid(id)) return null;
  return db.collection<WebsiteContentDraftDoc>(COLLECTIONS.websiteContentDrafts).findOne({ _id: new ObjectId(id) });
}

export async function createDraftFromLiveEntity(input: {
  entityKey: string;
  actorId: string;
}) {
  const all = await buildContentStudioSnapshot();
  const entity = all.find((item) => item.entityKey === input.entityKey);
  if (!entity) throw new DomainError("NOT_FOUND", "Unknown content entity.", 404);
  const db = await getDb();
  const now = new Date();
  const doc: WebsiteContentDraftDoc = {
    _id: new ObjectId(),
    entityKey: entity.entityKey,
    kind: entity.kind,
    sectionId: entity.sectionId,
    status: "DRAFT",
    version: 1,
    mediaFields: structuredClone(entity.mediaFields),
    snapshotAt: now,
    createdBy: input.actorId,
    updatedBy: input.actorId,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection(COLLECTIONS.websiteContentDrafts).insertOne(doc);
  return doc;
}

export async function updateContentDraft(input: {
  id: string;
  actorId: string;
  expectedVersion: number;
  mediaFields: ContentMediaField[];
}) {
  const db = await getDb();
  const _id = new ObjectId(input.id);
  const existing = await db.collection<WebsiteContentDraftDoc>(COLLECTIONS.websiteContentDrafts).findOne({ _id });
  if (!existing) throw new DomainError("NOT_FOUND", "Draft not found.", 404);
  if (existing.version !== input.expectedVersion) {
    throw new DomainError("CONFLICT", "Draft was updated elsewhere.", 409);
  }
  if (existing.status === "PUBLISHED" || existing.status === "ARCHIVED") {
    throw new DomainError("CONFLICT", "Published drafts are read-only.", 409);
  }
  const nextVersion = existing.version + 1;
  await db.collection(COLLECTIONS.websiteContentDrafts).updateOne(
    { _id, version: input.expectedVersion },
    {
      $set: {
        mediaFields: input.mediaFields,
        version: nextVersion,
        updatedBy: input.actorId,
        updatedAt: new Date(),
      },
    },
  );
  return getContentDraft(input.id);
}

async function transitionDraft(
  id: string,
  actorId: string,
  from: WebsiteContentDraftStatus[],
  to: WebsiteContentDraftStatus,
  extra?: Record<string, unknown>,
) {
  const db = await getDb();
  const _id = new ObjectId(id);
  const result = await db.collection(COLLECTIONS.websiteContentDrafts).findOneAndUpdate(
    { _id, status: { $in: from } },
    { $set: { status: to, updatedBy: actorId, updatedAt: new Date(), ...extra } },
    { returnDocument: "after" },
  );
  if (!result) throw new DomainError("CONFLICT", "Draft status no longer allows this action.", 409);
  return result as WebsiteContentDraftDoc;
}

export async function submitDraftForReview(id: string, actorId: string) {
  return transitionDraft(id, actorId, ["DRAFT"], "IN_REVIEW");
}

export async function approveDraft(id: string, actorId: string, note?: string) {
  return transitionDraft(id, actorId, ["IN_REVIEW"], "APPROVED", {
    approvedBy: actorId,
    approvedAt: new Date(),
    reviewNote: note ?? "",
  });
}

export async function publishApprovedDraft(input: {
  id: string;
  actorId: string;
  requestId?: string;
}) {
  const draft = await getContentDraft(input.id);
  if (!draft || draft.status !== "APPROVED") {
    throw new DomainError("CONFLICT", "Only approved drafts can be published.", 409);
  }
  const db = await getDb();
  const publishedAt = new Date();

  if (draft.kind === "static_slot") {
    await db.collection(COLLECTIONS.websiteContentRevisions).insertOne({
      entityKey: draft.entityKey,
      kind: draft.kind,
      mediaFields: draft.mediaFields,
      publishedAt,
      publishedBy: input.actorId,
      note: "Static slot publish records intent only; public rendering remains code-managed.",
    });
  } else if (draft.kind === "room" && draft.entityKey.startsWith("room:")) {
    const slug = draft.entityKey.slice("room:".length);
    const images = draft.mediaFields
      .filter((f) => f.publicId)
      .map((field, order) => ({
        publicId: String(field.publicId),
        alt: { en: field.label, ru: field.label },
        order: field.displayOrder ?? order,
      }));
    const room = await db.collection(COLLECTIONS.rooms).findOne({ slug });
    if (!room) throw new DomainError("NOT_FOUND", "Room not found.", 404);
    await db.collection(COLLECTIONS.rooms).updateOne(
      { slug, version: room.version },
      { $set: { images, updatedAt: publishedAt }, $inc: { version: 1 } },
    );
  } else if (draft.kind === "event" && draft.entityKey.startsWith("event:")) {
    const slug = draft.entityKey.slice("event:".length);
    const hero = draft.mediaFields.find((f) => f.key === "hero" && f.publicId);
    const event = await db.collection(COLLECTIONS.events).findOne({ slug });
    if (!event) throw new DomainError("NOT_FOUND", "Event not found.", 404);
    await db.collection(COLLECTIONS.events).updateOne(
      { slug, version: event.version },
      {
        $set: {
          heroMedia: hero?.publicId ? { publicId: hero.publicId, resourceType: "image" as const } : event.heroMedia,
          updatedAt: publishedAt,
        },
        $inc: { version: 1 },
      },
    );
  } else if (draft.kind === "menu_item" && draft.entityKey.startsWith("menu:")) {
    const id = draft.entityKey.slice("menu:".length);
    if (!ObjectId.isValid(id)) throw new DomainError("NOT_FOUND", "Menu item not found.", 404);
    const card = draft.mediaFields.find((f) => f.key === "card");
    const item = await db.collection(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(id) });
    if (!item) throw new DomainError("NOT_FOUND", "Menu item not found.", 404);
    const image = card?.publicId ?? card?.previewPath ?? item.image;
    await db.collection(COLLECTIONS.menuItems).updateOne(
      { _id: new ObjectId(id), version: item.version },
      { $set: { image, updatedAt: publishedAt }, $inc: { version: 1 } },
    );
  } else {
    throw new DomainError("CONFLICT", "Publishing is not enabled for this entity type yet.", 409);
  }

  await db.collection(COLLECTIONS.websiteContentRevisions).insertOne({
    entityKey: draft.entityKey,
    kind: draft.kind,
    draftId: draft._id,
    mediaFields: draft.mediaFields,
    publishedAt,
    publishedBy: input.actorId,
  });

  await transitionDraft(input.id, input.actorId, ["APPROVED"], "PUBLISHED", { publishedAt });

  await writeAuditLog({
    actorId: input.actorId,
    action: "content.publish",
    targetType: "content_draft",
    targetId: input.id,
    requestId: input.requestId ?? "",
    summary: `Published content draft ${draft.entityKey}`,
  });

  return getContentDraft(input.id);
}

export async function listContentRevisions(entityKey: string) {
  const db = await getDb();
  return db
    .collection(COLLECTIONS.websiteContentRevisions)
    .find({ entityKey })
    .sort({ publishedAt: -1 })
    .limit(50)
    .toArray();
}