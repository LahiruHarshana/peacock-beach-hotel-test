"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { AdminDataTable, type AdminDataTableColumn } from "@/components/admin-v2/tables/admin-data-table";
import { AdminStatusBadge } from "@/components/admin-v2/ui/admin-status-badge";
import { AdminViewToggle } from "@/components/admin-v2/filters/admin-view-toggle";
import { AdminButton } from "@/components/admin-v2/ui/admin-button";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { formatHotelDateTime } from "@/lib/admin/timezone";
import type { EnquiryListRow } from "@/lib/enquiries/dto";

export type PipelineColumn = {
  status: string;
  total: number;
  loaded: number;
  hasMore: boolean;
  page: number;
  pageSize: number;
  items: EnquiryListRow[];
};

export function EnquiriesWorkspace({
  rows,
  pipeline,
  view,
}: {
  rows: EnquiryListRow[];
  pipeline: PipelineColumn[];
  view: "list" | "pipeline";
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [currentView, setCurrentView] = useState<"list" | "pipeline">(view);
  const filterQuery = useMemo(() => {
    const clone = new URLSearchParams(params.toString());
    clone.delete("view");
    clone.delete("page");
    return clone.toString();
  }, [params]);

  const columns = useMemo<AdminDataTableColumn<EnquiryListRow & { id: string }>[]>(
    () => [
      {
        id: "code",
        header: "Reference",
        cell: (row) => (
          <Link href={`/admin/enquiries/${row.id}`} className="font-medium text-[var(--admin-primary)] hover:underline">
            {row.code}
          </Link>
        ),
      },
      { id: "guest", header: "Guest", cell: (row) => row.guestDisplay },
      { id: "phone", header: "Phone", cell: (row) => row.phone ?? "—" },
      { id: "room", header: "Room", cell: (row) => row.roomTitle ?? "—" },
      { id: "guests", header: "Guests", cell: (row) => String(row.guests) },
      {
        id: "dates",
        header: "Stay",
        cell: (row) => (
          <span className="text-xs">
            {row.checkIn} → {row.checkOut}
          </span>
        ),
      },
      { id: "channel", header: "Channel", cell: (row) => row.channel },
      {
        id: "status",
        header: "Status",
        cell: (row) => <AdminStatusBadge status={row.status} />,
      },
      { id: "priority", header: "Priority", cell: (row) => row.priority },
      {
        id: "followUp",
        header: "Next follow-up",
        cell: (row) => (row.nextFollowUpAt ? formatHotelDateTime(new Date(row.nextFollowUpAt)) : "—"),
      },
      {
        id: "created",
        header: "Submitted",
        cell: (row) => formatHotelDateTime(new Date(row.createdAt)),
      },
    ],
    [],
  );

  function switchView(next: "list" | "pipeline") {
    setCurrentView(next);
    const search = new URLSearchParams(params.toString());
    search.set("view", next);
    router.replace(`/admin/enquiries?${search.toString()}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminViewToggle
          value={currentView}
          options={[
            { value: "list", label: "List" },
            { value: "pipeline", label: "Pipeline" },
          ]}
          onChange={switchView}
          ariaLabel="Enquiry view"
        />
        <AdminButton size="sm" variant="secondary" onClick={() => router.refresh()}>
          Refresh
        </AdminButton>
      </div>

      {currentView === "list" ? (
        <AdminDataTable columns={columns} rows={rows} storageKey="enquiries-inbox" emptyTitle="No enquiries match filters" />
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory" role="region" aria-label="Enquiry pipeline">
          {pipeline.map((col) => (
            <PipelineColumnPanel key={col.status} col={col} filterQuery={filterQuery} />
          ))}
        </div>
      )}
    </div>
  );
}

function PipelineColumnPanel({ col, filterQuery }: { col: PipelineColumn; filterQuery: string }) {
  const [items, setItems] = useState(col.items);
  const [page, setPage] = useState(col.page);
  const [hasMore, setHasMore] = useState(col.hasMore);
  const [loading, setLoading] = useState(false);

  const loadMore = useCallback(async () => {
    setLoading(true);
    try {
      const qs = filterQuery ? `${filterQuery}&` : "";
      const res = await fetch(
        `/api/admin/enquiries/pipeline?${qs}status=${encodeURIComponent(col.status)}&page=${page + 1}&limit=${col.pageSize}`,
      );
      const json = await res.json();
      if (!json.ok) {
        toast.error(json.error?.message ?? "Could not load more");
        return;
      }
      const nextItems = json.data.items as EnquiryListRow[];
      setItems((prev) => {
        const ids = new Set(prev.map((r) => r.id));
        return [...prev, ...nextItems.filter((r) => !ids.has(r.id))];
      });
      setPage(json.data.page);
      setHasMore(Boolean(json.data.hasMore));
    } finally {
      setLoading(false);
    }
  }, [col.pageSize, col.status, filterQuery, page]);

  return (
    <div className="min-w-[260px] max-w-[280px] shrink-0 snap-start">
      <h3 className="mb-2 flex items-center justify-between gap-2 text-sm font-semibold">
        <AdminStatusBadge status={col.status} />
        <span className="text-xs text-[var(--admin-text-secondary)]">
          {col.loaded}/{col.total}
          {hasMore ? "+" : ""}
        </span>
      </h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <AdminCard>
              <AdminCardBody className="p-3 text-sm">
                <Link href={`/admin/enquiries/${item.id}`} className="font-medium text-[var(--admin-primary)] hover:underline">
                  {item.code}
                </Link>
                <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">{item.guestDisplay}</p>
                <p className="text-xs">{item.roomTitle ?? "Room TBD"}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <AdminStatusBadge status={item.priority} />
                </div>
                {item.nextFollowUpAt ? (
                  <p className="mt-1 text-xs text-[var(--admin-text-secondary)]">
                    Follow-up {formatHotelDateTime(new Date(item.nextFollowUpAt))}
                  </p>
                ) : null}
              </AdminCardBody>
            </AdminCard>
          </li>
        ))}
        {items.length === 0 ? <li className="text-xs text-[var(--admin-text-secondary)]">Empty</li> : null}
      </ul>
      {hasMore ? (
        <AdminButton className="mt-2 w-full" size="sm" variant="secondary" disabled={loading} onClick={() => void loadMore()}>
          {loading ? "Loading…" : "Load more"}
        </AdminButton>
      ) : null}
    </div>
  );
}