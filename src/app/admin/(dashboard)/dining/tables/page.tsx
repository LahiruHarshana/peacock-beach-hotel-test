import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { DiningHoursV2 } from "@/components/admin-v2/modules/dining/dining-hours-v2";
import { TablesWorkspace, type TableRow } from "@/components/admin-v2/modules/dining/tables-workspace";
import { getDiningConfig, listTablesQuery } from "@/server/repositories/dining";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminTablesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const active = (Array.isArray(sp.active) ? sp.active[0] : sp.active) ?? "ALL";

  const [config, tables] = await Promise.all([
    getDiningConfig(),
    listTablesQuery({
      q,
      active: active === "true" || active === "false" ? active : "ALL",
    }),
  ]);

  const rows: TableRow[] = tables.map((t) => ({
    id: String(t._id),
    name: t.name,
    seats: t.seats,
    active: t.active,
    sortOrder: t.sortOrder,
    version: t.version,
  }));

  const activeCount = tables.filter((t) => t.active).length;
  const seats = tables.reduce((sum, t) => sum + (t.active ? t.seats : 0), 0);

  return (
    <AdminPage
      title="Tables"
      lede={`Seating lasts ${config.durationMinutes} minutes (${config.timezone}). Service runs ${config.openTime} to ${config.closeTime}.`}
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <AdminCard><AdminCardBody className="py-4"><p className="text-xs text-[var(--admin-text-secondary)]">Total</p><p className="text-2xl font-semibold">{tables.length}</p></AdminCardBody></AdminCard>
        <AdminCard><AdminCardBody className="py-4"><p className="text-xs text-[var(--admin-text-secondary)]">Active</p><p className="text-2xl font-semibold">{activeCount}</p></AdminCardBody></AdminCard>
        <AdminCard><AdminCardBody className="py-4"><p className="text-xs text-[var(--admin-text-secondary)]">Inactive</p><p className="text-2xl font-semibold">{tables.length - activeCount}</p></AdminCardBody></AdminCard>
        <AdminCard><AdminCardBody className="py-4"><p className="text-xs text-[var(--admin-text-secondary)]">Active seats</p><p className="text-2xl font-semibold">{seats}</p></AdminCardBody></AdminCard>
      </div>
      <DiningHoursV2
        openTime={config.openTime}
        closeTime={config.closeTime}
        slotMinutes={config.slotMinutes}
        durationMinutes={config.durationMinutes}
        maxPartySize={config.maxPartySize}
      />
      <div className="my-8" />
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search table name…"
          filters={[
            {
              name: "active",
              label: "Status",
              value: active,
              options: [
                { value: "ALL", label: "All" },
                { value: "true", label: "Active" },
                { value: "false", label: "Inactive" },
              ],
            },
          ]}
        />
      </Suspense>
      <TablesWorkspace tables={rows} />
    </AdminPage>
  );
}