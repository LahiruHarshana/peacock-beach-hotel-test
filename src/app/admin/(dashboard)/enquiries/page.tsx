import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { AdminStatCard } from "@/components/admin-v2/ui/admin-stat-card";
import { EnquiriesWorkspace, type PipelineColumn } from "@/components/admin-v2/modules/enquiries/enquiries-workspace";
import { AuthError, getAdminSessionUser, requireAdminPermission } from "@/lib/auth/session";
import { canViewEnquiryPii } from "@/lib/enquiries/permissions";
import { toListRow } from "@/lib/enquiries/dto";
import { ENQUIRY_PRIORITIES, ENQUIRY_STATUSES } from "@/lib/enquiries/types";
import {
  enquiryCrmSummary,
  enquiryPipelineCounts,
  listRoomEnquiriesForAdmin,
} from "@/server/repositories/room-enquiries";
import { Inbox } from "lucide-react";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PIPELINE_SLICE = 15;

export default async function AdminEnquiriesPage({ searchParams }: { searchParams: SearchParams }) {
  try {
    await requireAdminPermission("enquiries:read");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Room enquiries">
          <p className="text-sm text-[var(--admin-text-secondary)]">You do not have permission to view guest enquiries.</p>
        </AdminPage>
      );
    }
    throw error;
  }

  const user = await getAdminSessionUser();
  const includePii = user ? canViewEnquiryPii(user.role) : false;
  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 20;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const status = (Array.isArray(sp.status) ? sp.status[0] : sp.status) ?? "ALL";
  const priority = (Array.isArray(sp.priority) ? sp.priority[0] : sp.priority) ?? "ALL";
  const channel = (Array.isArray(sp.channel) ? sp.channel[0] : sp.channel) ?? "ALL";
  const assigned = (Array.isArray(sp.assigned) ? sp.assigned[0] : sp.assigned) ?? "ALL";
  const followUp = (Array.isArray(sp.followUp) ? sp.followUp[0] : sp.followUp) ?? "ALL";
  const from = (Array.isArray(sp.from) ? sp.from[0] : sp.from) ?? "";
  const to = (Array.isArray(sp.to) ? sp.to[0] : sp.to) ?? "";
  const view = (Array.isArray(sp.view) ? sp.view[0] : sp.view) === "pipeline" ? "pipeline" : "list";
  const sort = (Array.isArray(sp.sort) ? sp.sort[0] : sp.sort) === "updatedAt" ? "updatedAt" : "createdAt";
  const dir = (Array.isArray(sp.dir) ? sp.dir[0] : sp.dir) === "asc" ? "asc" : "desc";

  const [summary, listResult] = await Promise.all([
    enquiryCrmSummary(),
    listRoomEnquiriesForAdmin({
      page,
      pageSize,
      q,
      status: status as never,
      priority: priority as never,
      channel: channel as never,
      assigned: assigned as never,
      followUp: followUp as never,
      from: from || undefined,
      to: to || undefined,
      sort,
      dir,
      actorId: user?.id,
      searchPii: includePii && Boolean(q),
    }),
  ]);

  const pipelineStatuses = ENQUIRY_STATUSES.filter((s) => !["LOST", "CANCELLED", "SPAM"].includes(s));
  const pipelineColumns: PipelineColumn[] = await Promise.all(
    pipelineStatuses.map(async (pipelineStatus) => {
      const slice = await listRoomEnquiriesForAdmin({
        page: 1,
        pageSize: PIPELINE_SLICE,
        status: pipelineStatus,
        sort: "updatedAt",
        dir: "desc",
      });
      return {
        status: pipelineStatus,
        total: slice.total,
        loaded: slice.items.length,
        page: 1,
        pageSize: PIPELINE_SLICE,
        hasMore: slice.total > slice.items.length,
        items: slice.items.map((doc) => toListRow(doc, includePii)),
      };
    }),
  );
  const counts = await enquiryPipelineCounts();

  const rows = listResult.items.map((doc) => toListRow(doc, includePii));

  return (
    <AdminPage title="Room enquiries" lede="Guest enquiry CRM inbox — triage, assign, and follow up on room leads.">
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <AdminStatCard label="New" value={summary.newCount} icon={Inbox} />
        <AdminStatCard label="Active" value={summary.active} icon={Inbox} />
        <AdminStatCard label="Unassigned" value={summary.unassigned} icon={Inbox} />
        <AdminStatCard label="Follow-ups due" value={summary.dueFollowUps} icon={Inbox} />
        <AdminStatCard label="Overdue follow-ups" value={summary.overdueFollowUps} icon={Inbox} />
        <AdminStatCard label="Converted" value={summary.converted} icon={Inbox} />
      </div>
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder={includePii ? "Search code, room, or guest…" : "Search code or room…"}
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: [{ value: "ALL", label: "All" }, ...ENQUIRY_STATUSES.map((s) => ({ value: s, label: s }))],
            },
            {
              name: "priority",
              label: "Priority",
              value: priority,
              options: [{ value: "ALL", label: "All" }, ...ENQUIRY_PRIORITIES.map((p) => ({ value: p, label: p }))],
            },
            {
              name: "channel",
              label: "Channel",
              value: channel,
              options: [
                { value: "ALL", label: "All" },
                { value: "whatsapp", label: "WhatsApp" },
                { value: "telegram", label: "Telegram" },
              ],
            },
            {
              name: "assigned",
              label: "Assignment",
              value: assigned,
              options: [
                { value: "ALL", label: "All" },
                { value: "UNASSIGNED", label: "Unassigned" },
                { value: "ASSIGNED", label: "Assigned" },
                { value: "ME", label: "Assigned to me" },
              ],
            },
            {
              name: "followUp",
              label: "Follow-up",
              value: followUp,
              options: [
                { value: "ALL", label: "All" },
                { value: "DUE", label: "Due" },
                { value: "OVERDUE", label: "Overdue" },
              ],
            },
          ]}
        />
      </Suspense>
      <EnquiriesWorkspace rows={rows} pipeline={pipelineColumns} view={view} />
      {view === "list" ? (
        <div className="mt-4">
          <Suspense fallback={null}>
            <AdminPagination page={page} pageSize={listResult.pageSize} total={listResult.total} />
          </Suspense>
        </div>
      ) : (
        <p className="mt-4 text-xs text-[var(--admin-text-secondary)]">
          Pipeline totals: {counts.map((c) => `${c.status}: ${c.count}`).join(" · ")}
        </p>
      )}
    </AdminPage>
  );
}