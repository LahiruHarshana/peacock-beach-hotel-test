"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminLoadingButton } from "@/components/admin-v2/feedback/admin-loading-button";
import type { ContentEntityView, ContentStudioSectionId } from "@/lib/content/cms-types";

type Section = { id: ContentStudioSectionId; label: string };

type Props = {
  sections: Section[];
  initialSection: ContentStudioSectionId;
  initialEntities: ContentEntityView[];
  canWrite: boolean;
  canApprove: boolean;
  canPublish: boolean;
};

function previewSrc(field: ContentEntityView["mediaFields"][number]) {
  if (field.secureUrl) return field.secureUrl;
  if (field.previewPath) return field.previewPath;
  return null;
}

export function ContentStudioWorkspace({
  sections,
  initialSection,
  initialEntities,
  canWrite,
  canApprove,
  canPublish,
}: Props) {
  const router = useRouter();
  const [section, setSection] = useState<ContentStudioSectionId>(initialSection);
  const [entities, setEntities] = useState<ContentEntityView[]>(initialEntities);
  const [loading, setLoading] = useState(false);
  const [draftBusy, setDraftBusy] = useState<string | null>(null);

  const loadEntities = useCallback(async (sectionId: ContentStudioSectionId) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/content/entities?section=${sectionId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Failed to load entities");
      setEntities(json.data.entities ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Load failed");
      setEntities([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const onSelectSection = (id: ContentStudioSectionId) => {
    setSection(id);
    void loadEntities(id);
  };

  async function createDraft(entityKey: string) {
    if (!canWrite) return;
    setDraftBusy(entityKey);
    try {
      const res = await fetch("/api/admin/content/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityKey }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Draft creation failed");
      const draftId = String(json.data.draft._id);
      toast.success(`Draft created for ${entityKey}`);
      router.push(`/admin/content/drafts/${draftId}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Draft failed");
    } finally {
      setDraftBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {sections.map((item) => (
          <AdminButton
            key={item.id}
            type="button"
            size="sm"
            variant={item.id === section ? "primary" : "secondary"}
            onClick={() => onSelectSection(item.id)}
          >
            {item.label}
          </AdminButton>
        ))}
      </div>

      <p className="text-sm text-[var(--admin-text-secondary)]">
        Previews use the same originals as the public site. Hardcoded slots stay <strong>code-managed</strong> until an
        approved cutover. Database-backed entities only change on the live site after publish.
      </p>

      {loading ? <p className="text-sm">Loading content entities…</p> : null}

      <ul className="grid gap-4 lg:grid-cols-2">
        {entities.map((entity) => (
          <li key={entity.entityKey} className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
            <header className="mb-3 space-y-1">
              <p className="text-xs uppercase tracking-wide text-[var(--admin-text-secondary)]">{entity.entityKey}</p>
              <h3 className="text-base font-semibold">{entity.title}</h3>
              {entity.subtitle ? <p className="text-xs text-[var(--admin-text-secondary)]">{entity.subtitle}</p> : null}
              <p className="text-xs">
                Live: <strong>{entity.liveStatus ?? "—"}</strong>
              </p>
            </header>
            <div className="space-y-3">
              {entity.mediaFields.map((field) => {
                const src = previewSrc(field);
                return (
                  <div key={field.key} className="rounded-lg border border-[var(--admin-border)] p-3">
                    <p className="text-xs font-medium">{field.label}</p>
                    <p className="text-[10px] text-[var(--admin-text-secondary)]">
                      {field.renderingSource === "hardcoded" ? "Code-managed · " : "Database · "}
                      {field.isProtected ? "Protected · " : ""}
                      Import: {field.importStatus ?? "—"}
                    </p>
                    {field.previewPath ? (
                      <p className="mt-1 break-all font-mono text-[10px] text-[var(--admin-text-secondary)]">
                        {field.previewPath}
                      </p>
                    ) : null}
                    {field.publicId ? (
                      <p className="break-all font-mono text-[10px] text-[var(--admin-text-secondary)]">{field.publicId}</p>
                    ) : null}
                    {src ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={src} alt="" className="mt-2 h-36 w-full rounded object-cover" />
                    ) : (
                      <p className="mt-2 text-xs text-[var(--admin-text-secondary)]">No preview</p>
                    )}
                  </div>
                );
              })}
            </div>
            {canWrite && entity.kind !== "repository_file" ? (
              <div className="mt-4">
                {entity.mediaFields.some((f) => f.renderingSource === "hardcoded") ? (
                  <p className="mb-2 text-[10px] text-[var(--admin-text-secondary)]">
                    Code-managed slot — drafts record intent only; public paths are unchanged until an approved cutover.
                  </p>
                ) : null}
                <AdminLoadingButton
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={draftBusy === entity.entityKey}
                  onClick={() => createDraft(entity.entityKey)}
                >
                  Create draft from live
                </AdminLoadingButton>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {!loading && entities.length === 0 ? (
        <p className="text-sm text-[var(--admin-text-secondary)]">No entities in this section for your permissions.</p>
      ) : null}

      {canApprove || canPublish ? (
        <p className="text-xs text-[var(--admin-text-secondary)]">
          Use Publishing Center APIs for approve/publish:{" "}
          <code className="text-[10px]">/api/admin/content/drafts/[id]/approve</code> and{" "}
          <code className="text-[10px]">/publish</code>.
        </p>
      ) : null}
    </div>
  );
}