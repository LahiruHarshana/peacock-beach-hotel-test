"use client";

export function AdminViewToggle<T extends string>({
  value,
  options,
  onChange,
  ariaLabel = "View",
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="inline-flex gap-1 rounded-lg border border-[var(--admin-border)] p-0.5" role="group" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium ${
            value === opt.value
              ? "bg-[var(--admin-primary)] text-white"
              : "text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-muted)]"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}