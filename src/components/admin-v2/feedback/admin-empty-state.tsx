import type { LucideIcon } from "lucide-react";

export function AdminEmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--admin-radius-lg)] border border-dashed border-[var(--admin-border)] bg-[var(--admin-surface-muted)] px-6 py-12 text-center">
      <Icon className="h-8 w-8 text-[var(--admin-text-secondary)]" aria-hidden />
      <p className="mt-3 text-sm font-medium text-[var(--admin-text-primary)]">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-[var(--admin-text-secondary)]">{description}</p> : null}
    </div>
  );
}