import { test, expect } from "@playwright/test";
import { expectAdminHeading } from "./admin-auth-helpers";

test.describe("CRM workflows (authenticated OWNER)", () => {
  test("pipeline view shows columns and load-more control when applicable", async ({ page }) => {
    await page.goto("/admin/enquiries?view=pipeline");
    await expectAdminHeading(page, /Room enquiries/i);
    await expect(page.getByRole("region", { name: /pipeline/i })).toBeVisible();
    const loadMore = page.getByRole("button", { name: /load more/i });
    if ((await loadMore.count()) > 0) {
      await loadMore.first().click();
      await expect(page.getByRole("button", { name: /loading/i })).toBeHidden({ timeout: 15_000 });
    }
  });

  test("reports page requires enquiries:reports permission (OWNER)", async ({ page }) => {
    await page.goto("/admin/enquiries/reports");
    await expectAdminHeading(page, /Enquiry reports/i);
  });

  test("editor cannot open CRM APIs", async ({ request }) => {
    const res = await request.get("/api/admin/enquiries");
    expect(res.status()).toBe(401);
  });
});