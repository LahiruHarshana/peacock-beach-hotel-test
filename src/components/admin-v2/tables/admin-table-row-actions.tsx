"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { MoreHorizontal } from "lucide-react";

export type RowAction = {
  id: string;
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

export function AdminTableRowActions({ actions, label = "Row actions" }: { actions: RowAction[]; label?: string }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--admin-border)] text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-muted)]"
          aria-label={label}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="z-50 min-w-[10rem] rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-1 shadow-lg"
          align="end"
        >
          {actions.map((action) => (
            <DropdownMenu.Item
              key={action.id}
              disabled={action.disabled}
              className={`cursor-pointer rounded-md px-3 py-2 text-sm outline-none hover:bg-[var(--admin-surface-muted)] ${
                action.destructive ? "text-[var(--admin-error)]" : "text-[var(--admin-text-primary)]"
              }`}
              onSelect={(e) => {
                e.preventDefault();
                action.onSelect();
              }}
            >
              {action.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}