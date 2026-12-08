import "server-only";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db/client";
import { COLLECTIONS } from "@/lib/db/collections";
import { DomainError } from "@/lib/errors/api";
import type {
  ContentCompareRow,
  ContentMediaField,
  WebsiteContentDraftDoc,
  WebsiteContentDraftStatus,
} from "@/lib/content/cms-types";
import { buildContentStudioSnapshot } from "@/server/services/website-content-snapshot";
import { writeAuditLog } from "@/server/audit/write-audit-log";
import { emitNotificationEvent } from "@/server/services/notifications/emit";
import { scheduleNotificationProcessing } from "@/server/services/notifications/schedule";
import { assertEntityAccess } from "@/lib/content/cms-permissions";
import type { UserRole } from "@/lib/auth/roles";
import { runCmsTransaction } from "@/lib/content/cms-transactions";
import type { ClientSession, Filter } from "mongodb";
import { getPublishSupport } from "@/lib/content/cms-publish-support";
import { fetchLiveEntityVersion, fetchLiveTranslationFields } from "@/server/services/website-content-live";
import type { SiteSettingsDoc } from "@/server/repositories/site-settings";

const SETTINGS_IMAGE_KEYS: Array<keyof SiteSettingsDoc> = [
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

const SETTINGS_TEXT_KEYS: Array<keyof SiteSettingsDoc> = [
  "brandName",
  "address",
  "metaDescription",
  "aboutBody",
  "restaurantIntro",
];

export type ContentDraftListQuery = {
  entityKey?: string;
  status?: WebsiteContentDraftStatus;
  authorId?: string;
  q?: string;
  page?: number;
  limit?: number;
};

export async function listContentDrafts(query: ContentDraftListQuery = {}) {
  const db = await getDb();
  const filter: Record<string, unknown> = {};
  if (query.entityKey) filter.entityKey = query.entityKey;
  if (query.status) filter.status = query.status;
  if (query.authorId) filter.createdBy = query.authorId;
  if (query.q?.trim()) {
    const pattern = query.q.trim();
    filter.$or = [{ entityKey: { $regex: pattern, $options: "i" } }, { status: pattern }];
  }
  const page = Math.max(query.page ?? 1, 1);
  const limit = Math.min(query.limit ?? 50, 100);
  const skip = (page - 1) * limit;
  const items = await db
    .collection<WebsiteContentDraftDoc>(COLLECTIONS.websiteContentDrafts)
    .find(filter)
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(limit)
    .toArray();
  const total = await db.collection(COLLECTIONS.websiteContentDrafts).countDocuments(filter);
  return { items, total, page, limit };
}

export async function getContentDraft(id: string) {
  const db = await getDb();
  if (!ObjectId.isValid(id)) return null;
  return db.collection<WebsiteContentDraftDoc>(COLLECTIONS.websiteContentDrafts).findOne({ _id: new ObjectId(id) });
}

export async function createDraftFromLiveEntity(input: {
  entityKey: string;
  actorId: string;
  role: UserRole;
}) {
  assertEntityAccess(input.role, input.entityKey, "write");
  const all = await buildContentStudioSnapshot();
  const entity = all.find((item) => item.entityKey === input.entityKey);
  if (!entity) throw new DomainError("NOT_FOUND", "Unknown content entity.", 404);
  const db = await getDb();
  const now = new Date();
  const translationFields = await fetchLiveTranslationFields(entity.entityKey);
  const doc: WebsiteContentDraftDoc = {
    _id: new ObjectId(),
    entityKey: entity.entityKey,
    kind: entity.kind,
    sectionId: entity.sectionId,
    status: "DRAFT",
    version: 1,
    mediaFields: structuredClone(entity.mediaFields),
    translationFields: Object.keys(translationFields).length ? structuredClone(translationFields) : undefined,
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
  translationFields?: Record<string, { en?: string; ru?: string }>;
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
  const statusReset =
    existing.status === "APPROVED" || existing.status === "IN_REVIEW"
      ? { status: "DRAFT" as const, approvedBy: undefined, approvedAt: undefined, approvedContentVersion: undefined }
      : {};
  await db.collection(COLLECTIONS.websiteContentDrafts).updateOne(
    { _id, version: input.expectedVersion },
    {
      $set: {
        mediaFields: input.mediaFields,
        ...(input.translationFields ? { translationFields: input.translationFields } : {}),
        version: nextVersion,
        updatedBy: input.actorId,
        updatedAt: new Date(),
        ...statusReset,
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
  const draft = await transitionDraft(id, actorId, ["DRAFT", "CHANGES_REQUESTED"], "IN_REVIEW");
  await emitNotificationEvent({
    eventType: "content.draft.submitted",
    entityType: "content_draft",
    entityId: id,
    actorId,
    payload: { entityKey: draft.entityKey, createdByStaffId: draft.createdBy },
  });
  scheduleNotificationProcessing();
  return draft;
}

export async function approveDraft(id: string, actorId: string, note?: string) {
  const draft = await getContentDraft(id);
  if (!draft) throw new DomainError("NOT_FOUND", "Draft not found.", 404);
  const approved = await transitionDraft(id, actorId, ["IN_REVIEW"], "APPROVED", {
    approvedBy: actorId,
    approvedAt: new Date(),
    reviewNote: note ?? "",
    approvedContentVersion: draft.version,
  });
  await emitNotificationEvent({
    eventType: "content.draft.approved",
    entityType: "content_draft",
    entityId: id,
    actorId,
    payload: { entityKey: approved.entityKey, createdByStaffId: approved.createdBy },
  });
  scheduleNotificationProcessing();
  return approved;
}

export async function requestDraftChanges(id: string, actorId: string, note: string) {
  if (!note.trim()) throw new DomainError("VALIDATION_ERROR", "Review comment is required.", 422);
  const draft = await transitionDraft(id, actorId, ["IN_REVIEW"], "CHANGES_REQUESTED", {
    reviewNote: note.trim(),
    approvedBy: undefined,
    approvedAt: undefined,
    approvedContentVersion: undefined,
  });
  await emitNotificationEvent({
    eventType: "content.draft.changes_requested",
    entityType: "content_draft",
    entityId: id,
    actorId,
    payload: { entityKey: draft.entityKey, createdByStaffId: draft.createdBy },
  });
  scheduleNotificationProcessing();
  return draft;
}

export async function archiveDraft(id: string, actorId: string) {
  return transitionDraft(id, actorId, ["DRAFT", "CHANGES_REQUESTED"], "ARCHIVED");
}

export async function restoreRevisionAsDraft(input: {
  revisionId: string;
  actorId: string;
  role: UserRole;
}) {
  const db = await getDb();
  if (!ObjectId.isValid(input.revisionId)) throw new DomainError("NOT_FOUND", "Revision not found.", 404);
  const revision = await db.collection(COLLECTIONS.websiteContentRevisions).findOne({ _id: new ObjectId(input.revisionId) });
  if (!revision?.entityKey) throw new DomainError("NOT_FOUND", "Revision not found.", 404);
  assertEntityAccess(input.role, String(revision.entityKey), "write");
  const now = new Date();
  const doc: WebsiteContentDraftDoc = {
    _id: new ObjectId(),
    entityKey: String(revision.entityKey),
    kind: revision.kind as WebsiteContentDraftDoc["kind"],
    sectionId: "homepage",
    status: "DRAFT",
    version: 1,
    mediaFields: structuredClone(revision.mediaFields as ContentMediaField[]),
    translationFields: revision.translationFields
      ? structuredClone(revision.translationFields as Record<string, { en?: string; ru?: string }>)
      : undefined,
    snapshotAt: now,
    createdBy: input.actorId,
    updatedBy: input.actorId,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection(COLLECTIONS.websiteContentDrafts).insertOne(doc);
  return doc;
}

async function applyPublishToLiveEntity(
  db: Awaited<ReturnType<typeof getDb>>,
  draft: WebsiteContentDraftDoc,
  publishedAt: Date,
  session?: ClientSession,
) {
  const opts = session ? { session } : undefined;
  if (draft.kind === "static_slot" || draft.kind === "repository_file") {
    throw new DomainError("CONFLICT", "This entity is not publishable to live content.", 409);
  }
  if (draft.kind === "room" && draft.entityKey.startsWith("room:")) {
    const slug = draft.entityKey.slice("room:".length);
    const images = draft.mediaFields
      .filter((f) => f.publicId)
      .map((field, order) => ({
        publicId: String(field.publicId),
        alt: { en: field.label, ru: field.label },
        order: field.displayOrder ?? order,
      }));
    const room = await db.collection(COLLECTIONS.rooms).findOne({ slug }, opts);
    if (!room) throw new DomainError("NOT_FOUND", "Room not found.", 404);
    const set: Record<string, unknown> = { images, updatedAt: publishedAt };
    if (draft.translationFields?.name) set.name = draft.translationFields.name;
    if (draft.translationFields?.description) set.description = draft.translationFields.description;
    const result = await db.collection(COLLECTIONS.rooms).updateOne(
      { slug, version: room.version },
      { $set: set, $inc: { version: 1 } },
      opts,
    );
    if (result.matchedCount === 0) throw new DomainError("CONFLICT", "Room version conflict.", 409);
    return;
  }
  if (draft.kind === "event" && draft.entityKey.startsWith("event:")) {
    const slug = draft.entityKey.slice("event:".length);
    const hero = draft.mediaFields.find((f) => f.key === "hero" && f.publicId);
    const event = await db.collection(COLLECTIONS.events).findOne({ slug }, opts);
    if (!event) throw new DomainError("NOT_FOUND", "Event not found.", 404);
    const set: Record<string, unknown> = {
      heroMedia: hero?.publicId ? { publicId: hero.publicId, resourceType: "image" as const } : event.heroMedia,
      updatedAt: publishedAt,
    };
    if (draft.translationFields?.title) set.title = draft.translationFields.title;
    if (draft.translationFields?.description) set.description = draft.translationFields.description;
    const result = await db.collection(COLLECTIONS.events).updateOne(
      { slug, version: event.version },
      { $set: set, $inc: { version: 1 } },
      opts,
    );
    if (result.matchedCount === 0) throw new DomainError("CONFLICT", "Event version conflict.", 409);
    return;
  }
  if (draft.kind === "menu_item" && draft.entityKey.startsWith("menu:")) {
    const id = draft.entityKey.slice("menu:".length);
    if (!ObjectId.isValid(id)) throw new DomainError("NOT_FOUND", "Menu item not found.", 404);
    const card = draft.mediaFields.find((f) => f.key === "card");
    const item = await db.collection(COLLECTIONS.menuItems).findOne({ _id: new ObjectId(id) }, opts);
    if (!item) throw new DomainError("NOT_FOUND", "Menu item not found.", 404);
    const image = card?.publicId ?? card?.previewPath ?? item.image;
    const set: Record<string, unknown> = { image, updatedAt: publishedAt };
    if (draft.translationFields?.name) set.name = draft.translationFields.name;
    if (draft.translationFields?.description) set.description = draft.translationFields.description;
    const result = await db.collection(COLLECTIONS.menuItems).updateOne(
      { _id: new ObjectId(id), version: item.version },
      { $set: set, $inc: { version: 1 } },
      opts,
    );
    if (result.matchedCount === 0) throw new DomainError("CONFLICT", "Menu item version conflict.", 409);
    return;
  }
  if (draft.kind === "site_settings" && draft.entityKey === "settings:main") {
    const settings = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).findOne({ _id: "main" }, opts);
    if (!settings) throw new DomainError("NOT_FOUND", "Site settings not found.", 404);
    const set: Record<string, unknown> = { lastUpdatedAt: publishedAt };
    for (const field of draft.mediaFields) {
      const key = field.key as keyof SiteSettingsDoc;
      if (SETTINGS_IMAGE_KEYS.includes(key) && field.publicId) {
        set[key] = field.publicId;
      }
    }
    for (const key of SETTINGS_TEXT_KEYS) {
      const value = draft.translationFields?.[String(key)];
      if (value) set[String(key)] = value;
    }
    const result = await db.collection<SiteSettingsDoc>(COLLECTIONS.siteSettings).updateOne(
      { _id: "main", version: settings.version } as Filter<SiteSettingsDoc>,
      { $set: set, $inc: { version: 1 } },
      opts,
    );
    if (result.matchedCount === 0) throw new DomainError("CONFLICT", "Settings version conflict.", 409);
    return;
  }
  throw new DomainError("CONFLICT", "Publishing is not enabled for this entity type yet.", 409);
}

export async function publishApprovedDraft(input: {
  id: string;
  actorId: string;
  role: UserRole;
  requestId?: string;
}) {
  const draft = await getContentDraft(input.id);
  if (!draft || draft.status !== "APPROVED") {
    throw new DomainError("CONFLICT", "Only approved drafts can be published.", 409);
  }
  assertEntityAccess(input.role, draft.entityKey, "write");
  const support = getPublishSupport(draft.kind, draft.entityKey);
  if (!support.canPublish) {
    throw new DomainError("CONFLICT", support.reason ?? "Entity is not publishable.", 409);
  }
  if (draft.approvedContentVersion != null && draft.approvedContentVersion !== draft.version) {
    throw new DomainError("CONFLICT", "Draft changed after approval; re-approve required.", 409);
  }
  const publishedAt = new Date();
  const db = await getDb();

  await runCmsTransaction(async ({ session }) => {
    const { assertRegisteredMediaActiveForReference } = await import("@/lib/media/media-reference-guard");
    await assertRegisteredMediaActiveForReference(draft.mediaFields.map((field) => field.publicId), { session });
    await applyPublishToLiveEntity(db, draft, publishedAt, session);
    await db.collection(COLLECTIONS.websiteContentRevisions).insertOne(
      {
        entityKey: draft.entityKey,
        kind: draft.kind,
        draftId: draft._id,
        mediaFields: draft.mediaFields,
        translationFields: draft.translationFields,
        publishedAt,
        publishedBy: input.actorId,
        source: "cms_publish",
      },
      { session },
    );
    const transitioned = await db.collection(COLLECTIONS.websiteContentDrafts).findOneAndUpdate(
      { _id: draft._id, status: "APPROVED" },
      { $set: { status: "PUBLISHED", publishedAt, updatedBy: input.actorId, updatedAt: publishedAt } },
      { returnDocument: "after", session },
    );
    if (!transitioned) throw new DomainError("CONFLICT", "Draft status no longer allows publish.", 409);
    await writeAuditLog(
      {
        actorId: input.actorId,
        action: "content.publish",
        targetType: "content_draft",
        targetId: input.id,
        requestId: input.requestId ?? "",
        summary: `Published content draft ${draft.entityKey}`,
      },
      { session },
    );
    await emitNotificationEvent(
      {
        eventType: "content.draft.published",
        entityType: "content_draft",
        entityId: input.id,
        actorId: input.actorId,
        payload: { entityKey: draft.entityKey },
      },
      { session },
    );
  });
  scheduleNotificationProcessing();

  return getContentDraft(input.id);
}

function compareMediaAndText(
  liveMedia: ContentMediaField[],
  draftMedia: ContentMediaField[],
  liveText: Record<string, { en?: string; ru?: string }>,
  draftText: Record<string, { en?: string; ru?: string }>,
): ContentCompareRow[] {
  const rows: ContentCompareRow[] = [];
  const liveByKey = new Map(liveMedia.map((field) => [field.key, field]));
  const draftByKey = new Map(draftMedia.map((field) => [field.key, field]));
  const mediaKeys = new Set([...liveByKey.keys(), ...draftByKey.keys()]);
  for (const key of mediaKeys) {
    const live = liveByKey.get(key);
    const draft = draftByKey.get(key);
    const liveId = live?.previewPath ?? live?.publicId ?? "";
    const draftId = draft?.previewPath ?? draft?.publicId ?? "";
    let status: ContentCompareRow["status"] = "unchanged";
    if (!live && draft) status = "added";
    else if (live && !draft) status = "removed";
    else if (liveId !== draftId || live?.displayOrder !== draft?.displayOrder) status = "changed";
    rows.push({
      key,
      kind: "media",
      status,
      label: draft?.label ?? live?.label ?? key,
      live,
      draft,
    });
  }
  const textKeys = new Set([...Object.keys(liveText), ...Object.keys(draftText)]);
  for (const key of textKeys) {
    const live = liveText[key];
    const draft = draftText[key];
    const unchanged =
      (live?.en ?? "") === (draft?.en ?? "") &&
      (live?.ru ?? "") === (draft?.ru ?? "");
    let status: ContentCompareRow["status"] = unchanged ? "unchanged" : "changed";
    if (!live && draft) status = "added";
    if (live && !draft) status = "removed";
    rows.push({ key, kind: "text", status, label: key, live, draft });
  }
  return rows;
}

export async function getContentPreview(draftId: string) {
  const draft = await getContentDraft(draftId);
  if (!draft) throw new DomainError("NOT_FOUND", "Draft not found.", 404);
  const live = (await buildContentStudioSnapshot()).find((entity) => entity.entityKey === draft.entityKey) ?? null;
  const liveText = await fetchLiveTranslationFields(draft.entityKey);
  const draftText = draft.translationFields ?? {};
  const comparison = compareMediaAndText(live?.mediaFields ?? [], draft.mediaFields, liveText, draftText);
  return {
    draftId,
    entityKey: draft.entityKey,
    status: draft.status,
    draftMedia: draft.mediaFields,
    liveMedia: live?.mediaFields ?? [],
    draftText,
    liveText,
    comparison,
    publishSupport: getPublishSupport(draft.kind, draft.entityKey),
    liveEntityVersion: await fetchLiveEntityVersion(draft.entityKey),
    note: "Admin-only content preview — not an exact public page render.",
  };
}

export async function getContentDraftEditorPayload(draftId: string) {
  const draft = await getContentDraft(draftId);
  if (!draft) throw new DomainError("NOT_FOUND", "Draft not found.", 404);
  const preview = await getContentPreview(draftId);
  const live = (await buildContentStudioSnapshot()).find((entity) => entity.entityKey === draft.entityKey) ?? null;
  return {
    draft,
    liveEntity: live,
    preview,
    publishSupport: preview.publishSupport,
    textFieldKeys: Object.keys(preview.liveText).length ? Object.keys(preview.liveText) : Object.keys(draft.translationFields ?? {}),
  };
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