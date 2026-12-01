import { AdminSkeleton } from "@/components/admin-v2/feedback/admin-skeleton";

export default function AdminLoading() {
  return (
    <section className="mx-auto w-full max-w-7xl" aria-busy="true" aria-live="polite">
      <AdminSkeleton className="h-8 w-48" />
      <AdminSkeleton className="mt-2 h-4 w-96 max-w-full" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <AdminSkeleton key={i} className="h-28 rounded-[var(--admin-radius-lg)]" />
        ))}
      </div>
    </section>
  );
}