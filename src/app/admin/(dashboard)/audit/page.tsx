import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminDateRangeFilter } from "@/components/admin-v2/filters/admin-date-range-filter";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { AuditWorkspace } from "@/components/admin-v2/modules/audit/audit-workspace";
import { AuthError, requireAdminPermission } from "@/lib/auth/session";
import { listAuditDistinctValues, listAuditLogsForAdmin } from "@/server/repositories/audit";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminAuditPage({ searchParams }: { searchParams: SearchParams }) {
  try {
    await requireAdminPermission("audit:read");
  } catch (error) {
    if (error instanceof AuthError) {
      return (
        <AdminPage title="Audit">
          <p className="text-sm text-[var(--admin-text-secondary)]" role="alert">
            You do not have permission to view the audit log.
          </p>
        </AdminPage>
      );
    }
    throw error;
  }

  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 50;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const targetType = (Array.isArray(sp.targetType) ? sp.targetType[0] : sp.targetType) ?? "";
  const action = (Array.isArray(sp.action) ? sp.action[0] : sp.action) ?? "";
  const actorId = (Array.isArray(sp.actorId) ? sp.actorId[0] : sp.actorId) ?? "";
  const from = (Array.isArray(sp.from) ? sp.from[0] : sp.from) ?? "";
  const to = (Array.isArray(sp.to) ? sp.to[0] : sp.to) ?? "";

  const [{ items, total, pageSize: limit }, distinct] = await Promise.all([
    listAuditLogsForAdmin({
      page,
      pageSize,
      q,
      targetType: targetType || undefined,
      action: action || undefined,
      actorId: actorId || undefined,
      from: from || undefined,
      to: to || undefined,
    }),
    listAuditDistinctValues(),
  ]);

  const rows = items.map((log) => ({
    id: String(log._id),
    at: new Date(log.at as Date).toISOString(),
    action: String(log.action),
    targetType: String(log.targetType),
    targetId: String(log.targetId),
    summary: String(log.summary),
    actorId: log.actorId ? String(log.actorId) : undefined,
  }));

  return (
    <AdminPage
      title="Audit"
      lede="Read-only activity from staff mutations. Sensitive payloads are not shown."
    >
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search action, target, or summary…"
          filters={[
            {
              name: "targetType",
              label: "Module",
              value: targetType || "ALL",
              options: [
                { value: "ALL", label: "All modules" },
                ...distinct.targetTypes.map((t) => ({ value: t, label: t })),
              ],
            },
            {
              name: "action",
              label: "Action",
              value: action || "ALL",
              options: [
                { value: "ALL", label: "All actions" },
                ...distinct.actions.map((a) => ({ value: a, label: a })),
              ],
            },
            {
              name: "actorId",
              label: "Actor",
              value: actorId || "ALL",
              options: [
                { value: "ALL", label: "All actors" },
                ...distinct.actorIds.map((id) => ({ value: id, label: id })),
              ],
            },
          ]}
        />
      </Suspense>
      <Suspense fallback={null}>
        <AdminDateRangeFilter fromValue={from} toValue={to} label="Event date" />
      </Suspense>
      <AuditWorkspace rows={rows} filterOptions={distinct} />
      <div className="mt-4">
        <Suspense fallback={null}>
          <AdminPagination page={page} pageSize={limit} total={total} />
        </Suspense>
      </div>
    </AdminPage>
  );
}