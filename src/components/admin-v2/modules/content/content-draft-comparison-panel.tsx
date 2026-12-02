"use client";

import type { ContentCompareRow } from "@/lib/content/cms-types";
import type { ContentMediaField } from "@/lib/content/cms-types";

function MediaThumb({ field }: { field?: ContentMediaField }) {
  if (!field) return <span className="text-xs text-[var(--admin-text-secondary)]">—</span>;
  const src = field.previewPath ?? field.secureUrl ?? null;
  if (!src) {
    return (
      <p className="text-xs font-mono text-[var(--admin-text-secondary)]">
        {field.publicId ?? "No preview"}
      </p>
    );
  }
  return (
    <div className="space-y-1">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src.startsWith("/") ? src : src} alt="" className="h-24 w-full max-w-[12rem] rounded-lg object-cover ring-1 ring-[var(--admin-border)]" />
      <p className="text-xs font-mono text-[var(--admin-text-secondary)]">{field.previewPath ?? field.publicId}</p>
    </div>
  );
}

function TextBlock({ value }: { value?: { en?: string; ru?: string } }) {
  if (!value) return <span className="text-xs text-[var(--admin-text-secondary)]">—</span>;
  return (
    <div className="space-y-1 text-xs">
      <p>
        <span className="font-medium uppercase text-[var(--admin-text-secondary)]">EN </span>
        {value.en?.trim() || <em className="text-[var(--admin-text-secondary)]">empty</em>}
      </p>
      <p>
        <span className="font-medium uppercase text-[var(--admin-text-secondary)]">RU </span>
        {value.ru?.trim() || <em className="text-[var(--admin-text-secondary)]">empty</em>}
      </p>
    </div>
  );
}

const statusClass: Record<ContentCompareRow["status"], string> = {
  unchanged: "border-[var(--admin-border)]",
  changed: "border-amber-500/50 bg-amber-500/5",
  added: "border-emerald-500/40 bg-emerald-500/5",
  removed: "border-rose-500/40 bg-rose-500/5",
};

export function ContentDraftComparisonPanel({ rows }: { rows: ContentCompareRow[] }) {
  const changed = rows.filter((r) => r.status !== "unchanged");
  return (
    <div className="space-y-3">
      <p className="text-sm text-[var(--admin-text-secondary)]">
        {changed.length} changed field{changed.length === 1 ? "" : "s"} · content-level comparison (not a full public page render)
      </p>
      <div className="grid gap-3 lg:grid-cols-1">
        {rows.map((row) => (
          <article
            key={`${row.kind}-${row.key}`}
            className={`rounded-xl border p-3 ${statusClass[row.status]}`}
          >
            <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-medium">{row.label}</h3>
              <span className="rounded-md bg-[var(--admin-surface-muted)] px-2 py-0.5 text-xs uppercase">{row.status}</span>
            </header>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-medium uppercase text-[var(--admin-text-secondary)]">Published</p>
                {row.kind === "media" ? (
                  <MediaThumb field={row.live as ContentMediaField | undefined} />
                ) : (
                  <TextBlock value={row.live as { en?: string; ru?: string } | undefined} />
                )}
              </div>
              <div>
                <p className="mb-1 text-xs font-medium uppercase text-[var(--admin-text-secondary)]">Draft</p>
                {row.kind === "media" ? (
                  <MediaThumb field={row.draft as ContentMediaField | undefined} />
                ) : (
                  <TextBlock value={row.draft as { en?: string; ru?: string } | undefined} />
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}