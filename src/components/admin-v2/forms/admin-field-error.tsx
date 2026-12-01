export function AdminFieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="mt-1 text-xs text-[var(--admin-error)]" role="alert">
      {message}
    </p>
  );
}