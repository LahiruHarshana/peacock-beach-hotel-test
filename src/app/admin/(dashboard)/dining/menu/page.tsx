import { Suspense } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { AdminListToolbar } from "@/components/admin-v2/filters/admin-list-toolbar";
import { AdminCard, AdminCardBody } from "@/components/admin-v2/ui/admin-card";
import { MenuWorkspace } from "@/components/admin-v2/modules/dining/menu-workspace";
import { AdminPagination } from "@/components/admin-v2/tables/admin-pagination";
import { MENU_CATEGORY_NAMES } from "@/lib/dining/menu-catalog";
import { listMenuForAdminQuery } from "@/server/repositories/dining";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminMenuPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page) || 1;
  const pageSize = Number(Array.isArray(sp.pageSize) ? sp.pageSize[0] : sp.pageSize) || 100;
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q) ?? "";
  const category = (Array.isArray(sp.category) ? sp.category[0] : sp.category) ?? "ALL";
  const published = (Array.isArray(sp.published) ? sp.published[0] : sp.published) ?? "ALL";

  const menuQuery = await listMenuForAdminQuery({
    page,
    pageSize,
    q,
    category:
      category && category !== "ALL" && MENU_CATEGORY_NAMES.includes(category) ? category : "ALL",
    published: published === "true" || published === "false" ? published : "ALL",
  });
  const { items, total, pageSize: limit, stats } = menuQuery;

  const rows = items.map((item) => ({
    id: String(item._id),
    version: item.version,
    nameEn: item.name.en,
    nameRu: item.name.ru,
    descriptionEn: item.description.en,
    descriptionRu: item.description.ru,
    price: item.price,
    currency: item.currency,
    category: item.category,
    published: item.published,
    orderable: item.orderable !== false,
    sortOrder: item.sortOrder,
  }));

  return (
    <AdminPage title="Menu" lede="Only published dishes appear on the public menu. Guests pay at the restaurant.">
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Matching</p>
            <p className="text-2xl font-semibold">{total}</p>
          </AdminCardBody>
        </AdminCard>
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Published</p>
            <p className="text-2xl font-semibold">{stats.published}</p>
          </AdminCardBody>
        </AdminCard>
        <AdminCard>
          <AdminCardBody className="py-4">
            <p className="text-xs text-[var(--admin-text-secondary)]">Unpublished</p>
            <p className="text-2xl font-semibold">{stats.drafts}</p>
          </AdminCardBody>
        </AdminCard>
      </div>
      <Suspense fallback={null}>
        <AdminListToolbar
          searchValue={q}
          searchPlaceholder="Search dish name…"
          filters={[
            {
              name: "category",
              label: "Category",
              value: category,
              options: [
                { value: "ALL", label: "All categories" },
                ...MENU_CATEGORY_NAMES.map((name) => ({ value: name, label: name })),
              ],
            },
            {
              name: "published",
              label: "Visibility",
              value: published,
              options: [
                { value: "ALL", label: "All items" },
                { value: "true", label: "Published" },
                { value: "false", label: "Unpublished" },
              ],
            },
          ]}
        />
      </Suspense>
      <MenuWorkspace rows={rows} />
      <div className="mt-4">
        <Suspense fallback={null}>
          <AdminPagination page={page} pageSize={limit} total={total} />
        </Suspense>
      </div>
    </AdminPage>
  );
}