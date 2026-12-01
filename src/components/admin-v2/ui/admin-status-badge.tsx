import { cn } from "@/lib/utils";
import { formatAdminStatus } from "@/lib/admin/formatters";

export function AdminStatusBadge({ status, className }: { status: string; className?: string }) {
  const normalized = status.toUpperCase();
  const tone =
    normalized === "PUBLISHED" || normalized === "APPROVED" || normalized === "COMPLETED" || normalized === "CONFIRMED"
      ? "bg-emerald-500/15 text-[var(--admin-success)]"
      : normalized === "DRAFT" || normalized === "PENDING" || normalized === "RECEIVED"
        ? "bg-amber-500/15 text-[var(--admin-warning)]"
        : normalized === "CANCELLED" || normalized === "REJECTED" || normalized === "NO_SHOW"
          ? "bg-red-500/15 text-[var(--admin-error)]"
          : "bg-[var(--admin-surface-muted)] text-[var(--admin-text-secondary)]";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium capitalize",
        tone,
        className,
      )}
    >
      {formatAdminStatus(status)}
    </span>
  );
}