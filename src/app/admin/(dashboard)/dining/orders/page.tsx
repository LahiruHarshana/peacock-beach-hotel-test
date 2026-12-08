import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { OrdersWorkspace, type OrderRow } from "@/components/admin-v2/modules/dining/orders-workspace";
import { StaffOrderCreator, type StaffMenuItem } from "@/components/admin-v2/modules/dining/staff-order-creator";
import { listMenu, listOrdersForBoard, listOrdersQuery, type OrderStatus } from "@/server/repositories/dining";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 30;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const status = (Array.isArray(sp.status) ? sp.status[0] : sp.status) ?? "ALL";

  const [listResult, boardResult, menuDocs] = await Promise.all([
    listOrdersQuery({
    page,
    pageSize,
    q,
    status:
      status === "ALL"
        ? "ALL"
        : (["RECEIVED", "PREPARING", "READY", "COMPLETED", "CANCELLED"] as const).includes(status as OrderStatus)
          ? (status as OrderStatus)
          : "ALL",
    }),
    listOrdersForBoard(15, { staffKitchenOnly: true }),
    listMenu(true),
  ]);

  const staffMenu: StaffMenuItem[] = menuDocs.map((item) => ({
    id: String(item._id),
    nameEn: item.name.en,
    price: item.price,
    currency: item.currency,
    category: item.category,
    image: item.image ?? null,
    orderable: item.orderable !== false,
    optionGroups: item.optionGroups.map((group) => ({
      id: group.id,
      nameEn: group.name.en,
      required: group.required,
      choices: group.choices.map((choice) => ({
        id: choice.id,
        nameEn: choice.name.en,
        priceDelta: choice.priceDelta,
      })),
    })),
  }));

  const { items, total, pageSize: limit } = listResult;

  const orders: OrderRow[] = items.map((item) => ({
    id: String(item._id),
    code: item.code,
    guestName: item.guestName,
    phone: item.phone,
    reservationCode: item.reservationCode,
    itemCount: item.items.reduce((sum, line) => sum + line.quantity, 0),
    currency: item.currency,
    total: item.total,
    itemsSummary: item.items.map((line) => `${line.quantity}× ${line.name.en}`).join(", "),
    status: item.status,
    source: item.source,
    version: item.version,
    createdAt: item.createdAt.toISOString(),
  }));

  return (
    <AdminPage title="Orders" lede="Guests pay at the restaurant. Update the status as the kitchen works.">
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Matching orders</p>
            <p className="text-2xl font-semibold">{total}</p>
          </AdminCardBody>
        </AdminCard>
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Active (all pages)</p>
            <p className="text-2xl font-semibold">{boardResult.activeTotal}</p>
          </AdminCardBody>
        </AdminCard>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <StaffOrderCreator menuItems={staffMenu} />
      </div>
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search code, guest, or reservation…"
          filters={[
            {
              name: "status",
              label: "Status",
              value: status,
              options: [
                { value: "ALL", label: "All statuses" },
                { value: "RECEIVED", label: "Received" },
                { value: "PREPARING", label: "Preparing" },
                { value: "READY", label: "Ready" },
                { value: "COMPLETED", label: "Completed" },
                { value: "CANCELLED", label: "Cancelled" },
              ],
            },
          ]}
        />
      </Suspense>
      <OrdersWorkspace
        orders={orders}
        boardActiveTotal={boardResult.activeTotal}
        boardBuckets={Object.fromEntries(
          Object.entries(boardResult.buckets).map(([status, docs]) => [
            status,
            docs.map((item) => ({
              id: String(item._id),
              code: item.code,
              guestName: item.guestName,
              phone: item.phone,
              reservationCode: item.reservationCode,
              itemCount: item.items.reduce((sum, line) => sum + line.quantity, 0),
              currency: item.currency,
              total: item.total,
              itemsSummary: item.items.map((line) => `${line.quantity}× ${line.name.en}`).join(", "),
              status: item.status,
              source: item.source,
              version: item.version,
              createdAt: item.createdAt.toISOString(),
            })),
          ]),
        )}
      />
      <div className="mt-4">
        <Suspense fallback={null}>
          <AdminPagination page={page} pageSize={limit} total={total} />
        </Suspense>
      </div>
    </AdminPage>
  );
}