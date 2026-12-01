"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

export function AdminDateRangeFilter({
  fromName = "from",
  toName = "to",
  fromValue = "",
  toValue = "",
  label = "Date range",
}: {
  fromName?: string;
  toName?: string;
  fromValue?: string;
  toValue?: string;
  label?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function apply(name: string, value: string) {
    const trimmed = value.trim();
    if (trimmed && !/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "1");
    if (!trimmed) params.delete(name);
    else params.set(name, trimmed);
    router.push(`${pathname}?${params.toString()}`);
  }

  function clearRange() {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "1");
    params.delete(fromName);
    params.delete(toName);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <fieldset className="flex flex-wrap items-end gap-3">
      <legend className="sr-only">{label}</legend>
      <label className="flex flex-col gap-1 text-xs text-[var(--admin-text-secondary)]">
        From
        <AdminInput type="date" defaultValue={fromValue} onChange={(e) => apply(fromName, e.target.value)} />
      </label>
      <label className="flex flex-col gap-1 text-xs text-[var(--admin-text-secondary)]">
        To
        <AdminInput type="date" defaultValue={toValue} onChange={(e) => apply(toName, e.target.value)} />
      </label>
      {fromValue || toValue ? (
        <AdminButton type="button" variant="ghost" size="sm" onClick={clearRange}>
          Clear dates
        </AdminButton>
      ) : null}
    </fieldset>
  );
}