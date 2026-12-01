"use client";

import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { AdminViewToggle } from "@/components/admin-v2/filters/admin-view-toggle";
import { AdminDataTable } from "@/components/admin-v2/tables/admin-data-table";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { RoomRowActions } from "@/components/admin-v2/modules/rooms/room-row-actions";
import { formatHotelDateTime } from "@/lib/admin/timezone";

export type RoomRow = {
  id: string;
  slug: string;
  nameEn: string;
  capacity: number;
  priceDisplay: number | null;
  currency?: string;
  status: string;
  version: number;
  updatedAt: string;
  translation: string;
  thumbUrl: string | null;
};

export function RoomsListWorkspace({ rows }: { rows: RoomRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = (searchParams.get("view") as "table" | "grid") || "table";

  function setView(next: "table" | "grid") {
    const params = new URLSearchParams(searchParams.toString());
    params.set("view", next);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="space-y-4">
      <AdminViewToggle value={view} onChange={setView} options={[{ value: "table", label: "Table" }, { value: "grid", label: "Grid" }]} />
      {view === "grid" ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.length === 0 ? (
            <li className="text-sm text-[var(--admin-text-secondary)]">No rooms match your filters.</li>
          ) : (
            rows.map((room) => (
              <li key={room.id} className="overflow-hidden rounded-xl ring-1 ring-[var(--admin-border)]">
                {room.thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={room.thumbUrl} alt="" className="h-40 w-full object-cover" />
                ) : (
                  <div className="flex h-40 items-center justify-center bg-[var(--admin-surface-muted)] text-xs text-[var(--admin-text-secondary)]">
                    No image
                  </div>
                )}
                <div className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link href={`/admin/rooms/${room.id}`} className="font-semibold hover:underline">
                        {room.nameEn}
                      </Link>
                      <p className="text-xs text-[var(--admin-text-secondary)]">{room.slug}</p>
                    </div>
                    <AdminStatusBadge status={room.status} />
                  </div>
                  <p className="text-xs text-[var(--admin-text-secondary)]">
                    {room.translation} · cap {room.capacity}
                  </p>
                  <RoomRowActions id={room.id} slug={room.slug} status={room.status} version={room.version} />
                </div>
              </li>
            ))
          )}
        </ul>
      ) : (
        <AdminDataTable
          storageKey="rooms"
          rows={rows}
          columns={[
            {
              id: "room",
              header: "Room",
              cell: (room) => (
                <div className="flex items-center gap-3">
                  {room.thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={room.thumbUrl} alt="" className="h-10 w-14 rounded-md object-cover" />
                  ) : (
                    <span className="flex h-10 w-14 items-center justify-center rounded-md bg-[var(--admin-surface-muted)] text-xs">—</span>
                  )}
                  <Link href={`/admin/rooms/${room.id}`} className="font-medium hover:underline">
                    {room.nameEn}
                  </Link>
                </div>
              ),
            },
            { id: "slug", header: "Slug", cell: (r) => r.slug },
            { id: "capacity", header: "Capacity", cell: (r) => r.capacity },
            {
              id: "price",
              header: "Price",
              cell: (r) => (r.priceDisplay != null ? `${r.currency ?? "USD"} ${r.priceDisplay}` : "—"),
            },
            { id: "translation", header: "Translation", cell: (r) => r.translation },
            { id: "status", header: "Status", cell: (r) => <AdminStatusBadge status={r.status} /> },
            {
              id: "updated",
              header: "Updated",
              cell: (r) => (
                <span className="whitespace-nowrap text-[var(--admin-text-secondary)]">
                  {formatHotelDateTime(new Date(r.updatedAt))}
                </span>
              ),
            },
            {
              id: "actions",
              header: "Actions",
              hideable: false,
              cell: (r) => <RoomRowActions id={r.id} slug={r.slug} status={r.status} version={r.version} />,
            },
          ]}
        />
      )}
    </div>
  );
}