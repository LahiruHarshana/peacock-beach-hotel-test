import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { formatAdminNumber } from "@/lib/admin/formatters";

export function AdminStatCard({
  label,
  value,
  hint,
  href,
  icon: Icon,
}: {
  label: string;
  value: number;
  hint?: string;
  href?: string;
  icon: LucideIcon;
}) {
  const body = (
    <AdminCard className={href ? "transition-shadow hover:shadow-[var(--admin-shadow-md)]" : undefined}>
      <AdminCardBody className="flex items-start gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--admin-surface-muted)] text-[var(--admin-primary)]">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-medium text-[var(--admin-text-secondary)]">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-[var(--admin-text-primary)]">
            {formatAdminNumber(value)}
          </p>
          {hint ? <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">{hint}</p> : null}
        </div>
      </AdminCardBody>
    </AdminCard>
  );
  if (href) {
    return (
      <Link href={href} className="block rounded-[var(--admin-radius-lg)] focus-visible:outline-offset-4">
        {body}
      </Link>
    );
  }
  return body;
}