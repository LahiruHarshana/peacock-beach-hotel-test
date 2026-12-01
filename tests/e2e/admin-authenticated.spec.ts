import { test, expect } from "@playwright/test";
import { expectAdminHeading } from "./admin-auth-helpers";

test.describe("authenticated admin", () => {

  test("dashboard overview", async ({ page }) => {
    await page.goto("/admin");
    await expectAdminHeading(page, /^Dashboard$/i);
  });

  const modules: Array<{ path: string; heading: RegExp }> = [
    { path: "/admin/rooms", heading: /^Rooms$/i },
    { path: "/admin/events", heading: /^Events$/i },
    { path: "/admin/reviews", heading: /Guest reviews/i },
    { path: "/admin/dining/tables", heading: /^Tables$/i },
    { path: "/admin/dining/reservations", heading: /^Reservations$/i },
    { path: "/admin/dining/menu", heading: /^Menu$/i },
    { path: "/admin/dining/orders", heading: /^Orders$/i },
    { path: "/admin/media", heading: /^Media$/i },
    { path: "/admin/settings", heading: /^Settings$/i },
    { path: "/admin/audit", heading: /^Audit$/i },
    { path: "/admin/enquiries", heading: /Room enquiries/i },
    { path: "/admin/enquiries/follow-ups", heading: /^Follow-ups$/i },
    { path: "/admin/enquiries/reports", heading: /Enquiry reports/i },
  ];

  for (const mod of modules) {
    test(`loads ${mod.path}`, async ({ page }) => {
      await page.goto(mod.path);
      await expectAdminHeading(page, mod.heading);
    });
  }

  test("sign out returns to login", async ({ page }) => {
    await page.goto("/admin");
    await page.getByRole("button", { name: /^Sign out$/i }).first().click();
    await expect(page).toHaveURL(/\/admin\/login/, { timeout: 15_000 });
  });
});