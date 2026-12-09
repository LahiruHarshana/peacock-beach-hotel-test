"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { AdminViewToggle } from "@/components/admin-v2/filters/admin-view-toggle";
import { AdminDataTable } from "@/components/admin-v2/tables/admin-data-table";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { MenuItemEditorV2, type MenuItemEditorModel } from "@/components/admin-v2/modules/dining/menu-item-editor-v2";

export type MenuRow = MenuItemEditorModel & { id: string; version: number };

function shortDescription(text: string, max = 80) {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

export function MenuWorkspace({ rows }: { rows: MenuRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = (searchParams.get("view") as "table" | "grid") || "table";
  const [createOpen, setCreateOpen] = useState(false);
  const [edit, setEdit] = useState<MenuRow | null>(null);

  function setView(next: "table" | "grid") {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <AdminViewToggle value={view} onChange={setView} options={[
          { value: "table", label: "Table" },
          { value: "grid", label: "Grid" },
        ]} />
        <AdminButton type="button" size="sm" className="ml-auto" onClick={() => setCreateOpen(true)}>
          Add dish
        </AdminButton>
      </div>

      {view === "grid" ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((item) => (
            <li key={item.id} className="flex flex-col rounded-xl p-4 ring-1 ring-[var(--admin-border)]">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-[var(--admin-text-primary)]">{item.nameEn}</p>
                <p className="shrink-0 text-sm tabular-nums text-[var(--admin-text-secondary)]">
                  {item.currency} {item.price}
                </p>
              </div>
              <p className="mt-2 line-clamp-3 text-sm text-[var(--admin-text-secondary)]">
                {item.descriptionEn.trim() || "—"}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <AdminStatusBadge status={item.published ? "PUBLISHED" : "DRAFT"} />
                <span className="text-xs capitalize text-[var(--admin-text-secondary)]">{item.category}</span>
              </div>
              <AdminButton type="button" size="sm" variant="secondary" className="mt-3 w-fit" onClick={() => setEdit(item)}>
                Edit
              </AdminButton>
            </li>
          ))}
        </ul>
      ) : (
        <AdminDataTable
          storageKey="menu"
          rows={rows}
          columns={[
            { id: "name", header: "Dish", cell: (r) => r.nameEn },
            {
              id: "description",
              header: "Description",
              cell: (r) => (
                <span className="line-clamp-2 max-w-md text-[var(--admin-text-secondary)]">
                  {shortDescription(r.descriptionEn) || "—"}
                </span>
              ),
            },
            { id: "category", header: "Category", cell: (r) => r.category },
            { id: "price", header: "Price", cell: (r) => `${r.currency} ${r.price}` },
            { id: "status", header: "Status", cell: (r) => <AdminStatusBadge status={r.published ? "PUBLISHED" : "DRAFT"} /> },
            {
              id: "orderable",
              header: "Ordering",
              cell: (r) => (
                <AdminStatusBadge status={r.orderable !== false ? "AVAILABLE" : "SOLD_OUT"} />
              ),
            },
            {
              id: "actions",
              header: "Actions",
              hideable: false,
              cell: (r) => (
                <AdminButton type="button" size="sm" variant="secondary" onClick={() => setEdit(r)}>
                  Edit
                </AdminButton>
              ),
            },
          ]}
        />
      )}

      <MenuItemEditorV2
        key={createOpen ? "create-open" : "create-closed"}
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
      />
      <MenuItemEditorV2
        key={edit?.id ?? "edit-none"}
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        mode="edit"
        initial={edit ?? undefined}
      />
    </div>
  );
}