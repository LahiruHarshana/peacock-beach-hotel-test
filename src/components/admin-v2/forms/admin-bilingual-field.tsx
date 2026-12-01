"use client";

import { useState } from "react";
import { translationComplete } from "@/lib/admin/localized";
import { AdminFieldError } from "@/components/admin-v2/forms/admin-field-error";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";

export function AdminBilingualField({
  labelEn,
  labelRu,
  nameEn,
  nameRu,
  enValue,
  ruValue,
  errorsEn,
  errorsRu,
  multiline = false,
  onEnChange,
  onRuChange,
}: {
  labelEn: string;
  labelRu: string;
  nameEn: string;
  nameRu: string;
  enValue: string;
  ruValue: string;
  errorsEn?: string[];
  errorsRu?: string[];
  multiline?: boolean;
  onEnChange?: (v: string) => void;
  onRuChange?: (v: string) => void;
}) {
  const [tab, setTab] = useState<"en" | "ru" | "both">("both");
  const complete = translationComplete({ en: enValue, ru: ruValue });
  const fieldClass =
    "w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 py-2 text-sm text-[var(--admin-text-primary)]";

  return (
    <div className="space-y-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface-muted)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-[var(--admin-text-primary)]">Bilingual content</p>
        <span
          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
            complete ? "bg-emerald-500/15 text-[var(--admin-success)]" : "bg-amber-500/15 text-[var(--admin-warning)]"
          }`}
        >
          {complete ? "EN + RU complete" : "Missing translation"}
        </span>
        <div className="flex gap-1 rounded-lg border border-[var(--admin-border)] p-0.5">
          {(["en", "ru", "both"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTab(mode)}
              className={`rounded-md px-2 py-1 text-xs font-medium uppercase ${
                tab === mode ? "bg-[var(--admin-primary)] text-white" : "text-[var(--admin-text-secondary)]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>
      {(tab === "en" || tab === "both") && (
        <div>
          <label htmlFor={nameEn} className="mb-1 block text-xs font-medium text-[var(--admin-text-secondary)]">
            {labelEn}
          </label>
          {multiline ? (
            <textarea
              id={nameEn}
              name={nameEn}
              rows={5}
              value={enValue}
              onChange={(e) => onEnChange?.(e.target.value)}
              className={fieldClass}
            />
          ) : (
            <AdminInput id={nameEn} name={nameEn} value={enValue} onChange={(e) => onEnChange?.(e.target.value)} />
          )}
          <AdminFieldError message={errorsEn?.[0]} />
        </div>
      )}
      {(tab === "ru" || tab === "both") && (
        <div>
          <label htmlFor={nameRu} className="mb-1 block text-xs font-medium text-[var(--admin-text-secondary)]">
            {labelRu}
          </label>
          {multiline ? (
            <textarea
              id={nameRu}
              name={nameRu}
              rows={5}
              value={ruValue}
              onChange={(e) => onRuChange?.(e.target.value)}
              className={fieldClass}
            />
          ) : (
            <AdminInput id={nameRu} name={nameRu} value={ruValue} onChange={(e) => onRuChange?.(e.target.value)} />
          )}
          <AdminFieldError message={errorsRu?.[0]} />
        </div>
      )}
    </div>
  );
}
