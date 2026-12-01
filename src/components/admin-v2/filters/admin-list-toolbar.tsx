"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminInput } from "@/components/admin-v2/ui/admin-input";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

type FilterSelect = {
  name: string;
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
};

export function AdminListToolbar(props: {
  searchPlaceholder?: string;
  searchValue?: string;
  filters?: FilterSelect[];
}) {
  return <AdminListToolbarInner key={props.searchValue ?? ""} {...props} />;
}

function AdminListToolbarInner({
  searchPlaceholder = "Search…",
  searchValue = "",
  filters = [],
}: {
  searchPlaceholder?: string;
  searchValue?: string;
  filters?: FilterSelect[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchValue);

  function apply(patch: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", "1");
    for (const [key, value] of Object.entries(patch)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (q === searchValue) return;
      apply({ q: q.trim() || undefined });
    }, 350);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounced URL sync; apply is stable enough for this toolbar
  }, [q, searchValue]);

  return (
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
        <AdminInput
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label="Search"
          className="max-w-md"
        />
        {filters.map((filter) => (
          <label key={filter.name} className="flex flex-col gap-1 text-xs text-[var(--admin-text-secondary)]">
            {filter.label}
            <select
              className="h-10 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-sm text-[var(--admin-text-primary)]"
              value={filter.value}
              onChange={(e) => apply({ [filter.name]: e.target.value === "ALL" ? undefined : e.target.value })}
            >
              {filter.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <AdminButton
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => {
          setQ("");
          router.push(pathname);
        }}
      >
        Clear filters
      </AdminButton>
    </div>
  );
}