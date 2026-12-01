import type { ChildrenProps } from "@/types/page-props";

export default function AdminLoginLayout({ children }: ChildrenProps) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--admin-accent)] text-lg font-bold text-[var(--admin-sidebar)]">
            P
          </span>
          <h1 className="mt-4 text-2xl font-semibold text-[var(--admin-text-primary)]">Peacock Beach Hotel</h1>
          <p className="mt-1 text-sm text-[var(--admin-text-secondary)]">Staff sign in to the content portal</p>
        </div>
        {children}
      </div>
    </div>
  );
}