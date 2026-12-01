export function AdminFormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-surface)] p-5 sm:p-6">
      <header className="mb-4 border-b border-[var(--admin-border)] pb-3">
        <h2 className="text-base font-semibold text-[var(--admin-text-primary)]">{title}</h2>
        {description ? <p className="mt-1 text-sm text-[var(--admin-text-secondary)]">{description}</p> : null}
      </header>
      <div className="space-y-4">{children}</div>
    </section>
  );
}