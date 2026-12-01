import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const AdminInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function AdminInput(
  { className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={cn(
        "h-10 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text-primary)] outline-none placeholder:text-[var(--admin-text-secondary)] disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
});