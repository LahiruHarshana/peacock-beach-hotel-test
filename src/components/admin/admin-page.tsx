import type { ReactNode } from "react";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin-v2/layout/admin-page-header";
import { cn } from "@/lib/utils";

export function AdminPage({
  title,
  lede,
  action,
  children,
}: {
  eyebrow?: string;
  title: string;
  lede?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="mx-auto w-full max-w-7xl">
      <AdminPageHeader title={title} description={lede} actions={action} />
      {children}
    </section>
  );
}

export function adminPrimaryLinkClass() {
  return cn(
    "inline-flex h-10 items-center rounded-lg bg-[var(--admin-primary)] px-4 text-sm font-medium text-white transition-colors hover:bg-[var(--admin-primary-hover)]",
  );
}

export function adminTableClass() {
  return "overflow-x-auto rounded-[var(--admin-radius-lg)] border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-[var(--admin-shadow-sm)]";
}

export function AdminPrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={adminPrimaryLinkClass()}>
      {children}
    </Link>
  );
}