"use client";

export function AdminValidationSummary({ errors }: { errors: Record<string, string[]> }) {
  const lines = Object.entries(errors).flatMap(([key, messages]) =>
    messages.map((message) => (key === "_errors" ? message : `${key}: ${message}`)),
  );
  if (!lines.length) return null;
  return (
    <div
      className="rounded-lg border border-[var(--admin-error)]/30 bg-red-500/5 px-4 py-3 text-sm text-[var(--admin-error)]"
      role="alert"
    >
      <p className="font-medium">Please fix the following:</p>
      <ul className="mt-2 list-inside list-disc space-y-1">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}