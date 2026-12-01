"use client";

export default function AdminDashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="px-5 py-16 sm:px-8">
      <h1 className="font-serif text-3xl">The admin desk is unavailable</h1>
      <p className="mt-4 max-w-md text-mocha/75">The page could not be loaded. Try again in a moment.</p>
      <button type="button" className="mt-6 underline" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
