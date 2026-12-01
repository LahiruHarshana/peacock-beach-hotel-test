"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { Columns3 } from "lucide-react";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";

export type ColumnVisibilityOption = { id: string; label: string; visible: boolean };

export function AdminColumnVisibility({
  columns,
  onToggle,
}: {
  columns: ColumnVisibilityOption[];
  onToggle: (id: string, visible: boolean) => void;
}) {
  const hideable = columns.filter((c) => c.id !== "actions");
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <AdminButton type="button" variant="secondary" size="sm">
          <Columns3 className="h-4 w-4" aria-hidden />
          Columns
        </AdminButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="z-50 min-w-[12rem] rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2 shadow-lg"
          align="end"
        >
          {hideable.map((col) => (
            <DropdownMenu.CheckboxItem
              key={col.id}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-none hover:bg-[var(--admin-surface-muted)]"
              checked={col.visible}
              onCheckedChange={(checked) => onToggle(col.id, checked === true)}
            >
              {col.label}
            </DropdownMenu.CheckboxItem>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}