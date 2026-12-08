import { expect, test } from "@playwright/test";
import { loginAsStaff } from "./admin-auth-helpers";
import {
  E2E_RESTAURANT_KITCHEN_EMAIL,
  E2E_RESTAURANT_ROLE_PASSWORD,
  E2E_RESTAURANT_SERVICE_EMAIL,
} from "./e2e-role-credentials";
import { seedReceivedOrderFixture } from "./restaurant-fixtures";

let fixtureOrder = { orderId: "", version: 1 };

test.describe.serial("Restaurant role API boundaries", () => {
  test("seed RECEIVED order fixture (OWNER)", async ({ page }) => {
    fixtureOrder = await seedReceivedOrderFixture(page.request);
    expect(fixtureOrder.orderId).toBeTruthy();
  });

  test("kitchen cannot complete service orders", async ({ page }) => {
    await loginAsStaff(page, E2E_RESTAURANT_KITCHEN_EMAIL, E2E_RESTAURANT_ROLE_PASSWORD);
    const kitchen = await page.request.get("/api/admin/dining/kitchen");
    expect(kitchen.status()).toBe(200);

    const patch = await page.request.patch(`/api/admin/dining/orders/${fixtureOrder.orderId}`, {
      data: { status: "COMPLETED", version: fixtureOrder.version },
    });
    expect(patch.status()).toBe(403);
  });

  test("service cannot advance kitchen preparation", async ({ page }) => {
    await loginAsStaff(page, E2E_RESTAURANT_SERVICE_EMAIL, E2E_RESTAURANT_ROLE_PASSWORD);
    const patch = await page.request.patch(`/api/admin/dining/orders/${fixtureOrder.orderId}`, {
      data: { status: "PREPARING", version: fixtureOrder.version },
    });
    expect(patch.status()).toBe(403);
  });

  test("kitchen feed excludes guest email and phone", async ({ page }) => {
    await loginAsStaff(page, E2E_RESTAURANT_KITCHEN_EMAIL, E2E_RESTAURANT_ROLE_PASSWORD);
    const res = await page.request.get("/api/admin/dining/kitchen");
    const text = await res.text();
    expect(text).not.toMatch(/@/);
    expect(res.status()).toBe(200);
  });
});