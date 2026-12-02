"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AdminBilingualField } from "@/components/admin-v2/forms/admin-bilingual-field";
import { AdminFormSection } from "@/components/admin-v2/forms/admin-form-section";
import { AdminStickyFormFooter } from "@/components/admin-v2/forms/admin-sticky-form-footer";
import { AdminUnsavedChangesGuard } from "@/components/admin-v2/forms/admin-unsaved-changes-guard";
import { AdminConfirmDialog } from "@/components/admin-v2/dialogs/admin-confirm-dialog";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { ContentDraftComparisonPanel } from "@/components/admin-v2/modules/content/content-draft-comparison-panel";
import type { ContentMediaField, WebsiteContentDraftStatus } from "@/lib/content/cms-types";
import type { ContentCompareRow } from "@/lib/content/cms-types";
import type { PublishSupportMatrix } from "@/lib/content/cms-publish-support";

type DraftDoc = {
  _id: string;
  entityKey: string;
  kind: string;
  status: WebsiteContentDraftStatus;
  version: number;
  mediaFields: ContentMediaField[];
  translationFields?: Record<string, { en?: string; ru?: string }>;
  reviewNote?: string;
  approvedContentVersion?: number;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
};

type EditorPayload = {
  draft: DraftDoc;
  preview: {
    comparison: ContentCompareRow[];
    liveText: Record<string, { en?: string; ru?: string }>;
    publishSupport: PublishSupportMatrix;
    liveEntityVersion: number | null;
    note: string;
  };
  liveEntity?: { title?: string; subtitle?: string; liveStatus?: string };
  textFieldKeys: string[];
};

function labelForTextField(key: string, kind: string) {
  if (key === "name") return "Name";
  if (key === "title") return "Title";
  if (key === "description") return "Description";
  if (key === "brandName") return "Brand name";
  if (key === "address") return "Address";
  if (key === "metaDescription") return "Meta description";
  if (key === "aboutBody") return "About body";
  if (key === "restaurantIntro") return "Restaurant intro";
  return `${kind}: ${key}`;
}

export function ContentDraftEditorWorkspace({
  draftId,
  canApprove,
  canPublish,
}: {
  draftId: string;
  canApprove: boolean;
  canPublish: boolean;
}) {
  const [payload, setPayload] = useState<EditorPayload | null>(null);
  const [mediaFields, setMediaFields] = useState<ContentMediaField[]>([]);
  const [translationFields, setTranslationFields] = useState<Record<string, { en?: string; ru?: string }>>({});
  const [version, setVersion] = useState(1);
  const [status, setStatus] = useState<WebsiteContentDraftStatus>("DRAFT");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [tab, setTab] = useState<"edit" | "compare">("edit");

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/content/drafts/${draftId}/detail`);
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load draft");
    const data = json.data as EditorPayload;
    const d = {
      ...data.draft,
      _id: String(data.draft._id),
      updatedAt: String(data.draft.updatedAt),
      createdAt: String(data.draft.createdAt),
    };
    setPayload({ ...data, draft: d });
    setMediaFields(structuredClone(data.draft.mediaFields));
    setTranslationFields(structuredClone(data.draft.translationFields ?? data.preview.liveText ?? {}));
    setVersion(data.draft.version);
    setStatus(data.draft.status);
    setDirty(false);
  }, [draftId]);

  useEffect(() => {
  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    void load().catch((error) => toast.error(error instanceof Error ? error.message : "Load failed"));
  }, [load]);

  const readOnly = status === "PUBLISHED" || status === "ARCHIVED";
  const publishSupport = payload?.preview.publishSupport;
  const textKeys = useMemo(
    () => payload?.textFieldKeys ?? Object.keys(translationFields),
    [payload?.textFieldKeys, translationFields],
  );

  async function saveDraft() {
    setBusy("save");
    try {
      const res = await fetch(`/api/admin/content/drafts/${draftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version, mediaFields, translationFields }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Save failed");
      toast.success("Draft saved");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setBusy(null);
    }
  }

  function discard() {
    if (!payload) return;
    setMediaFields(structuredClone(payload.draft.mediaFields));
    setTranslationFields(structuredClone(payload.draft.translationFields ?? payload.preview.liveText ?? {}));
    setDirty(false);
    toast.message("Discarded unsaved edits");
  }

  async function workflow(path: string, body?: object) {
    setBusy(path);
    try {
      const res = await fetch(`/api/admin/content/drafts/${draftId}${path}`, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Action failed");
      toast.success("Updated");
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed");
    } finally {
      setBusy(null);
    }
  }

  if (!payload) {
    return <p className="text-sm text-[var(--admin-text-secondary)]">Loading draft…</p>;
  }

  return (
    <div className="space-y-6 pb-24">
      <AdminUnsavedChangesGuard dirty={dirty} />
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-[var(--admin-text-secondary)]">Draft · v{version}</p>
          <h2 className="text-lg font-semibold">{payload.liveEntity?.title ?? payload.draft.entityKey}</h2>
          <p className="font-mono text-xs text-[var(--admin-text-secondary)]">{payload.draft.entityKey}</p>
          <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">
            Updated {payload.draft.updatedAt} · author {payload.draft.updatedBy}
          </p>
        </div>
        <AdminStatusBadge status={status} />
      </header>

      {publishSupport && !publishSupport.canPublish ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-100">
          {publishSupport.label}: {publishSupport.reason}
        </p>
      ) : null}

      {payload.draft.reviewNote ? (
        <div className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-3 text-sm">
          <p className="text-xs font-medium uppercase text-[var(--admin-text-secondary)]">Review comment</p>
          <p>{payload.draft.reviewNote}</p>
        </div>
      ) : null}

      <div className="flex gap-2">
        <AdminButton type="button" size="sm" variant={tab === "edit" ? "primary" : "secondary"} onClick={() => setTab("edit")}>
          Edit
        </AdminButton>
        <AdminButton type="button" size="sm" variant={tab === "compare" ? "primary" : "secondary"} onClick={() => setTab("compare")}>
          Compare to live
        </AdminButton>
        <Link href={`/admin/content/publishing?draft=${draftId}`} className="text-sm text-[var(--admin-primary)] underline self-center">
          Publishing Center
        </Link>
      </div>

      {tab === "compare" ? <ContentDraftComparisonPanel rows={payload.preview.comparison} /> : null}

      {tab === "edit" ? (
        <>
          <AdminFormSection title="Original media" description="Approved local paths are shown for code-managed slots. Database fields may reference Cloudinary.">
            <ul className="grid gap-4 sm:grid-cols-2">
              {mediaFields.map((field) => {
                const src = field.previewPath ?? field.secureUrl;
                const codeManaged = field.renderingSource === "hardcoded";
                return (
                  <li key={field.key} className="rounded-xl border border-[var(--admin-border)] p-3">
                    <p className="text-sm font-medium">{field.label}</p>
                    <p className="text-xs text-[var(--admin-text-secondary)]">
                      {codeManaged ? "Code-managed · read-only" : "Database-managed"}
                    </p>
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={src} alt="" className="mt-2 h-32 w-full rounded-lg object-cover ring-1 ring-[var(--admin-border)]" />
                    ) : null}
                    <p className="mt-2 font-mono text-xs break-all">{field.previewPath ?? field.publicId ?? "—"}</p>
                    {!codeManaged && !readOnly ? (
                      <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">
                        Cloudinary ID: <span className="font-mono">{field.publicId ?? "—"}</span>
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </AdminFormSection>

          {textKeys.length > 0 ? (
            <AdminFormSection title="Bilingual content" description="English and Russian database fields only.">
              {textKeys.map((key) => (
                <AdminBilingualField
                  key={key}
                  labelEn={`${labelForTextField(key, payload.draft.kind)} (English)`}
                  labelRu={`${labelForTextField(key, payload.draft.kind)} (Russian)`}
                  nameEn={`${key}-en`}
                  nameRu={`${key}-ru`}
                  multiline={key === "description" || key.endsWith("Body") || key.endsWith("Intro")}
                  enValue={translationFields[key]?.en ?? ""}
                  ruValue={translationFields[key]?.ru ?? ""}
                  onEnChange={(v) => {
                    setTranslationFields((prev) => ({ ...prev, [key]: { ...prev[key], en: v } }));
                    setDirty(true);
                  }}
                  onRuChange={(v) => {
                    setTranslationFields((prev) => ({ ...prev, [key]: { ...prev[key], ru: v } }));
                    setDirty(true);
                  }}
                />
              ))}
            </AdminFormSection>
          ) : (
            <p className="text-sm text-[var(--admin-text-secondary)]">No database text fields for this entity (media-only or code-managed).</p>
          )}
        </>
      ) : null}

      <AdminStickyFormFooter>
        <div className="flex flex-wrap gap-2">
          <AdminLoadingButton loading={busy === "save"} type="button" disabled={readOnly || !dirty} onClick={() => void saveDraft()}>
            Save draft
          </AdminLoadingButton>
          <AdminButton type="button" variant="secondary" disabled={!dirty} onClick={discard}>
            Discard changes
          </AdminButton>
          {!readOnly ? (
            <AdminLoadingButton loading={busy === "/submit"} type="button" variant="secondary" onClick={() => void workflow("/submit")}>
              Submit for review
            </AdminLoadingButton>
          ) : null}
          {canApprove && status === "IN_REVIEW" ? (
            <>
              <AdminLoadingButton loading={busy === "/approve"} type="button" onClick={() => void workflow("/approve")}>
                Approve
              </AdminLoadingButton>
              <AdminButton type="button" variant="secondary" onClick={() => void workflow("/request-changes", { note: payload.draft.reviewNote ?? "Changes required" })}>
                Request changes
              </AdminButton>
            </>
          ) : null}
          {canPublish && status === "APPROVED" && publishSupport?.canPublish ? (
            <AdminButton type="button" onClick={() => setConfirmPublish(true)}>
              Publish to live
            </AdminButton>
          ) : null}
          {status === "DRAFT" || status === "CHANGES_REQUESTED" ? (
            <AdminButton type="button" variant="secondary" onClick={() => void workflow("/archive")}>
              Archive
            </AdminButton>
          ) : null}
        </div>
      </AdminStickyFormFooter>

      <AdminConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title="Publish approved draft?"
        description="This updates live database content for this entity. Public hardcoded photography is unchanged. Original image paths remain unless an authorized admin changed database media references."
        confirmLabel="Publish"
        onConfirm={async () => {
          setConfirmPublish(false);
          await workflow("/publish");
        }}
      />
    </div>
  );
}