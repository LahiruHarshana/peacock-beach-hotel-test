"use client";

export function AdminStickyFormFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-[var(--admin-border)] bg-[var(--admin-surface)]/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>
    </div>
  );
}