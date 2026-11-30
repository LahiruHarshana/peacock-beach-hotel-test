import { AdminPage, adminTableClass } from "@/components/admin/admin-page";
import { MenuItemEditRow, MenuItemForm, type MenuItemRow } from "@/components/admin/dining-desk";
import { listMenu } from "@/server/repositories/dining";

export default async function AdminMenuPage() {
  const items = await listMenu(false);
  const rows: MenuItemRow[] = items.map((item) => ({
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
    sortOrder: item.sortOrder,
    image: item.image ?? null,
  }));

  return (
    <AdminPage title="Menu" lede="Only published dishes appear on the public menu. Guests pay at the restaurant.">
      <div className="mb-8">
        <MenuItemForm />
      </div>
      <div className={adminTableClass()}>
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-mocha/10 text-[0.65rem] uppercase tracking-[0.14rem] text-mocha/75">
            <tr>
              <th className="px-5 py-4">Dish</th>
              <th className="px-5 py-4">Price</th>
              <th className="px-5 py-4">Status</th>
              <th className="px-5 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-5 py-10 text-mocha/75" colSpan={4}>
                  No dishes yet.
                </td>
              </tr>
            ) : (
              rows.map((item) => <MenuItemEditRow key={item.id} item={item} />)
            )}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}