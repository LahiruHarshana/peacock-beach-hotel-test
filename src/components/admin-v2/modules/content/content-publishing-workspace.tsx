"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import { AdminConfirmDialog } from "@/components/admin-v2/dialogs/admin-confirm-dialog";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { ContentDraftComparisonPanel } from "@/components/admin-v2/modules/content/content-draft-comparison-panel";
import type { ContentCompareRow } from "@/lib/content/cms-types";
import type { PublishSupportMatrix } from "@/lib/content/cms-publish-support";

type Props = { canApprove: boolean; canPublish: boolean; initialDraftId?: string };

type DraftSummary = {
  _id: string;
  entityKey: string;
  status: string;
  version: number;
  approvedContentVersion?: number;
  updatedAt: string;
  createdBy: string;
  reviewNote?: string;
};

export function ContentPublishingWorkspace({ canApprove, canPublish, initialDraftId }: Props) {
  const [draftId, setDraftId] = useState(() => initialDraftId ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState<DraftSummary | null>(null);
  const [comparison, setComparison] = useState<ContentCompareRow[]>([]);
  const [publishSupport, setPublishSupport] = useState<PublishSupportMatrix | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);

  const loadDraft = useCallback(async (id: string) => {
    if (!id.trim()) return;
    const res = await fetch(`/api/admin/content/drafts/${id.trim()}/detail`);
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load draft");
    const d = json.data.draft;
    setDraft({
      _id: String(d._id),
      entityKey: d.entityKey,
      status: d.status,
      version: d.version,
      approvedContentVersion: d.approvedContentVersion,
      updatedAt: String(d.updatedAt),
      createdBy: d.createdBy,
      reviewNote: d.reviewNote,
    });
    setComparison(json.data.preview?.comparison ?? []);
    setPublishSupport(json.data.preview?.publishSupport ?? null);
  }, []);

  useEffect(() => {
    if (initialDraftId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from URL
      void loadDraft(initialDraftId).catch(() => undefined);
    }
  }, [initialDraftId, loadDraft]);

  const run = useCallback(
    async (path: string, body?: object) => {
      if (!draftId.trim()) {
        toast.error("Enter a draft ID");
        return;
      }
      setBusy(path);
      try {
        const res = await fetch(`/api/admin/content/drafts/${draftId.trim()}${path}`, {
          method: "POST",
          headers: body ? { "Content-Type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? "Action failed");
        toast.success("Workflow updated");
        await loadDraft(draftId.trim());
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Action failed");
      } finally {
        setBusy(null);
      }
    },
    [draftId, loadDraft],
  );

  const readiness =
    draft?.status === "APPROVED" &&
    publishSupport?.canPublish &&
    (draft.approvedContentVersion == null || draft.approvedContentVersion === draft.version);

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap gap-2 items-end">
        <label className="block text-sm flex-1 min-w-[12rem]">
          Draft ID
          <input
            className="mt-1 w-full rounded border border-[var(--admin-border)] bg-[var(--admin-surface)] px-2 py-1 font-mono text-xs"
            value={draftId}
            onChange={(e) => setDraftId(e.target.value)}
          />
        </label>
        <AdminButton type="button" size="sm" variant="secondary" onClick={() => void loadDraft(draftId)}>
          Load
        </AdminButton>
        {draft ? (
          <Link href={`/admin/content/drafts/${draft._id}`} className="text-sm text-[var(--admin-primary)] underline">
            Open editor
          </Link>
        ) : null}
      </div>

      {draft ? (
        <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-3">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div>
              <p className="font-mono text-xs">{draft.entityKey}</p>
              <p className="text-xs text-[var(--admin-text-secondary)]">
                v{draft.version} · updated {draft.updatedAt} · author {draft.createdBy}
              </p>
            </div>
            <AdminStatusBadge status={draft.status} />
          </div>
          {publishSupport ? (
            <p className="text-sm">
              {publishSupport.label}
              {!publishSupport.canPublish ? ` — ${publishSupport.reason}` : null}
            </p>
          ) : null}
          <p className="text-sm">
            Publication readiness:{" "}
            <span className={readiness ? "text-[var(--admin-success)]" : "text-[var(--admin-warning)]"}>
              {readiness ? "Ready" : draft.status === "APPROVED" ? "Re-approval required after edits" : "Not ready"}
            </span>
          </p>
          {draft.reviewNote ? (
            <p className="text-sm rounded-lg bg-[var(--admin-surface-muted)] p-2">Review: {draft.reviewNote}</p>
          ) : null}
        </div>
      ) : null}

      {comparison.length > 0 ? (
        <ContentDraftComparisonPanel rows={comparison.filter((r) => r.status !== "unchanged")} />
      ) : null}

      <p className="text-xs text-[var(--admin-text-secondary)]">
        Publish updates database-backed entities only. Hardcoded public photography and <code>messages/*.json</code> are unchanged.
      </p>

      <div className="flex flex-wrap gap-2">
        <AdminLoadingButton loading={busy === "/submit"} type="button" size="sm" onClick={() => run("/submit")}>
          Submit for review
        </AdminLoadingButton>
        {canApprove ? (
          <>
            <AdminLoadingButton loading={busy === "/approve"} type="button" size="sm" onClick={() => run("/approve", { note })}>
              Approve
            </AdminLoadingButton>
            <textarea
              className="w-full rounded border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2 text-xs"
              placeholder="Review note / changes requested comment"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <AdminButton type="button" size="sm" variant="secondary" onClick={() => run("/request-changes", { note })}>
              Request changes
            </AdminButton>
          </>
        ) : null}
        {canPublish && publishSupport?.canPublish ? (
          <AdminButton type="button" size="sm" onClick={() => setConfirmPublish(true)} disabled={!readiness}>
            Publish approved
          </AdminButton>
        ) : null}
        <AdminButton type="button" size="sm" variant="secondary" onClick={() => run("/archive")}>
          Archive draft
        </AdminButton>
      </div>

      <AdminConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title="Publish to live website?"
        description="This writes the approved draft to the database entity. Public hardcoded images are not switched automatically."
        confirmLabel="Publish"
        onConfirm={async () => {
          setConfirmPublish(false);
          await run("/publish");
        }}
      />
    </div>
  );
}