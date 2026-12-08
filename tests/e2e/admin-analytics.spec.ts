import { test, expect } from "@playwright/test";
import { expectAdminHeading } from "./admin-auth-helpers";

test.describe("Analytics & SEO workspace", () => {
  test("owner opens executive analytics with KPIs", async ({ page }) => {
    await page.goto("/admin/analytics?preset=last_7_days");
    await expectAdminHeading(page, /Executive analytics/i);
    await expect(page.getByRole("group", { name: "Analytics date range" })).toBeVisible();
    await page.goto("/admin/analytics?preset=last_7_days&compare=1");
    await expect(page.getByText(/Period .+→/).first()).toBeVisible();
  });

  test("owner opens enquiry and restaurant analytics charts", async ({ page }) => {
    await page.goto("/admin/analytics/enquiries?preset=last_30_days");
    await expectAdminHeading(page, /Enquiry analytics/i);
    await expect(page.getByRole("heading", { name: "Enquiries received (daily)" })).toBeVisible();
    await page.goto("/admin/analytics/restaurant?preset=last_30_days");
    await expectAdminHeading(page, /Restaurant analytics/i);
    await expect(page.getByRole("heading", { name: "Reservation status" })).toBeVisible();
  });

  test("owner opens report center and SEO overview", async ({ page }) => {
    await page.goto("/admin/reports");
    await expectAdminHeading(page, /Report center/i);
    await page.goto("/admin/seo");
    await expectAdminHeading(page, /SEO management/i);
    await page.goto("/admin/seo/audit");
    await expectAdminHeading(page, /SEO technical audit/i);
  });
});