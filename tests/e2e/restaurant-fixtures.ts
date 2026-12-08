import type { APIRequestContext } from "@playwright/test";

async function ensureWalkInTable(request: APIRequestContext): Promise<string> {
  const floor = await request.get("/api/admin/dining/floor-plan");
  const floorJson = await floor.json();
  const available = floorJson.data?.tables?.find(
    (row: { active: boolean; operationalStatus?: string; _id?: string; id?: string }) =>
      row.active && row.operationalStatus !== "OCCUPIED",
  );
  if (available) return String(available._id ?? available.id);

  const created = await request.post("/api/admin/dining/tables", {
    data: { name: `E2E Role ${Date.now()}`, seats: 4, active: true, sortOrder: 998 },
  });
  const body = await created.json();
  if (!created.ok() || !body.data?.id) {
    throw new Error(`Table fixture failed: ${created.status()} ${JSON.stringify(body)}`);
  }
  return String(body.data.id);
}

async function ensureOrderableMenuItem(request: APIRequestContext): Promise<string> {
  const menu = await request.get("/api/admin/dining/menu");
  const menuJson = await menu.json();
  const rows = Array.isArray(menuJson.data) ? menuJson.data : menuJson.data?.items ?? [];
  const existing = rows.find(
    (row: { orderable?: boolean; published?: boolean; _id?: string; id?: string }) =>
      row.orderable !== false && row.published !== false,
  );
  if (existing) return String(existing._id ?? existing.id);

  const created = await request.post("/api/admin/dining/menu", {
    data: {
      name: { en: "Role Fixture Dish", ru: "Role Fixture Dish" },
      description: { en: "E2E", ru: "E2E" },
      price: 10,
      currency: "USD",
      category: "food",
      published: true,
      orderable: true,
      sortOrder: 998,
      optionGroups: [],
    },
  });
  const createJson = await created.json();
  if (!created.ok() || !createJson.data?.id) {
    throw new Error(`Menu fixture failed: ${created.status()} ${JSON.stringify(createJson)}`);
  }
  return String(createJson.data.id);
}

export async function seedReceivedOrderFixture(request: APIRequestContext) {
  const tableId = await ensureWalkInTable(request);
  const walkIn = await request.post("/api/admin/dining/walk-ins", {
    data: { tableId, guestCount: 2, guestDisplayName: "Role Fixture" },
  });
  const walkJson = await walkIn.json();
  if (!walkIn.ok() || !walkJson.ok || !walkJson.data?.session) {
    throw new Error(`Walk-in fixture failed: ${walkIn.status()} ${JSON.stringify(walkJson)}`);
  }
  const sessionId = String(walkJson.data.session._id ?? walkJson.data.session.id);
  const menuItemId = await ensureOrderableMenuItem(request);

  let lastBody: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const order = await request.post("/api/admin/dining/orders", {
      data: {
        tableSessionId: sessionId,
        idempotencyKey: crypto.randomUUID(),
        items: [{ menuItemId, quantity: 1, selections: [] }],
      },
    });
    const orderJson = await order.json();
    lastBody = orderJson;
    if (order.ok() && orderJson.ok && orderJson.data?.id) {
      return {
        orderId: String(orderJson.data.id),
        version: Number(orderJson.data.version),
      };
    }
    const code = orderJson.error?.code;
    if (order.status() === 409 || code === "CONFLICT") continue;
    break;
  }
  throw new Error(`Order fixture failed after retries: ${JSON.stringify(lastBody)}`);
}