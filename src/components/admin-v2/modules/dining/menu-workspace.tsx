"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { AdminViewToggle } from "@/components/admin-v2/filters/admin-view-toggle";
import { AdminDataTable } from "@/components/admin-v2/tables/admin-data-table";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { MenuItemEditorV2, type MenuItemEditorModel } from "@/components/admin-v2/modules/dining/menu-item-editor-v2";
import { cloudinaryImageUrl } from "@/lib/media/cloudinary-client";

export type MenuRow = MenuItemEditorModel & { id: string; version: number };

export function MenuWorkspace({
  rows,
  library = [],
}: {
  rows: MenuRow[];
  library?: Array<{ publicId: string; url: string; secureUrl?: string }>;
}) {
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
            <li key={item.id} className="rounded-xl p-4 ring-1 ring-[var(--admin-border)]">
              <ItemThumb image={item.image} name={item.nameEn} />
              <p className="mt-2 font-semibold">{item.nameEn}</p>
              <p className="text-xs text-[var(--admin-text-secondary)]">{item.currency} {item.price}</p>
              <AdminStatusBadge status={item.published ? "PUBLISHED" : "DRAFT"} />
              <AdminButton type="button" size="sm" variant="secondary" className="mt-2" onClick={() => setEdit(item)}>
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
        library={library}
      />
      <MenuItemEditorV2
        key={edit?.id ?? "edit-none"}
        open={!!edit}
        onOpenChange={(o) => !o && setEdit(null)}
        mode="edit"
        initial={edit ?? undefined}
        library={library}
      />
    </div>
  );
}

function ItemThumb({ image }: { image: string | null; name: string }) {
  if (!image) return <div className="flex h-28 items-center justify-center rounded-lg bg-[var(--admin-surface-muted)] text-xs">No image</div>;
  const src = image.startsWith("http") || image.startsWith("/") ? image : cloudinaryImageUrl(image, 400);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="h-28 w-full rounded-lg object-cover" />
  );
}