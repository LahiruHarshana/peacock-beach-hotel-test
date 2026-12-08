import { expect, test } from "@playwright/test";

test.describe("Restaurant food service chain (OWNER)", () => {
  test("walk-in through order, kitchen, and session close", async ({ page }) => {
    const tableId = await ensureWalkInTable(page);
    const walkIn = await page.request.post("/api/admin/dining/walk-ins", {
      data: { tableId, guestCount: 2, guestDisplayName: "E2E Walk Party" },
    });
    expect(walkIn.ok()).toBeTruthy();
    const walkBody = await walkIn.json();
    const sessionId = String(walkBody.data.session._id ?? walkBody.data.session.id);

    const menuItemId = await ensureMenuItem(page);

    const create = await page.request.post("/api/admin/dining/orders", {
      data: {
        tableSessionId: sessionId,
        idempotencyKey: crypto.randomUUID(),
        items: [{ menuItemId, quantity: 1, selections: [] }],
      },
    });
    expect(create.ok()).toBeTruthy();
    const created = await create.json();
    expect(created.data.total).toBeGreaterThan(0);

    let version = created.data.version;
    const orderId = String(created.data.id);
    for (const status of ["PREPARING", "READY", "COMPLETED"] as const) {
      const patch = await page.request.patch(`/api/admin/dining/orders/${orderId}`, {
        data: { status, version },
      });
      expect(patch.ok()).toBeTruthy();
      version = (await patch.json()).data.version;
    }

    const close = await page.request.post(`/api/admin/dining/sessions/${sessionId}/close`, {});
    expect(close.ok()).toBeTruthy();

    const activities = await page.request.get(`/api/admin/dining/orders/${orderId}/activities`);
    expect(activities.ok()).toBeTruthy();

    await page.goto("/admin/dining/kitchen");
    await expect(page.getByRole("heading", { name: /Kitchen/i })).toBeVisible();
    await page.goto("/admin/dining/orders");
    await expect(page.getByRole("button", { name: /New staff order/i })).toBeVisible();
  });
});

async function ensureMenuItem(page: import("@playwright/test").Page) {
  const menu = await page.request.get("/api/admin/dining/menu");
  const menuJson = await menu.json();
  const rows = Array.isArray(menuJson.data) ? menuJson.data : menuJson.data.items;
  const item = rows?.find((row: { orderable?: boolean; published?: boolean }) =>
    row.orderable !== false && row.published !== false,
  );
  if (item) return String(item._id ?? item.id);

  const created = await page.request.post("/api/admin/dining/menu", {
    data: {
      name: { en: "E2E Soup", ru: "E2E Soup" },
      description: { en: "Synthetic e2e dish", ru: "Synthetic e2e dish" },
      price: 12,
      currency: "USD",
      category: "food",
      published: true,
      orderable: true,
      sortOrder: 999,
      optionGroups: [],
    },
  });
  expect(created.ok()).toBeTruthy();
  return String((await created.json()).data.id);
}

async function ensureWalkInTable(page: import("@playwright/test").Page) {
  const floor = await page.request.get("/api/admin/dining/floor-plan");
  const json = await floor.json();
  const available = json.data?.tables?.find(
    (row: { active: boolean; operationalStatus?: string }) =>
      row.active && row.operationalStatus !== "OCCUPIED",
  );
  if (available) return String(available._id ?? available.id);

  const created = await page.request.post("/api/admin/dining/tables", {
    data: { name: `E2E Food ${Date.now()}`, seats: 4, active: true, sortOrder: 999 },
  });
  expect(created.ok()).toBeTruthy();
  const body = await created.json();
  return String(body.data.id);
}