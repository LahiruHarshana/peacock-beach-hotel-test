import { cn } from "@/lib/utils";

export function AdminCard({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-[var(--admin-radius-lg)] border border-[var(--admin-border)] bg-[var(--admin-surface)] shadow-[var(--admin-shadow-sm)]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function AdminCardHeader({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("border-b border-[var(--admin-border)] px-5 py-4", className)}>{children}</div>;
}

export function AdminCardBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("p-5", className)}>{children}</div>;
}