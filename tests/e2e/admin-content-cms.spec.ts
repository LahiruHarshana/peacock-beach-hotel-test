import { expect, test } from "@playwright/test";

test.describe("CMS content (authenticated OWNER)", () => {
  test("content studio loads with sections", async ({ page }) => {
    await page.goto("/admin/content");
    await expect(page.getByRole("heading", { name: /content/i })).toBeVisible();
    await expect(page.getByText(/repository media|homepage/i).first()).toBeVisible();
  });

  test("drafts list page loads", async ({ page }) => {
    await page.goto("/admin/content/drafts");
    await expect(page.getByRole("heading", { name: /draft/i })).toBeVisible();
  });

  test("translations center lists entities", async ({ page }) => {
    await page.goto("/admin/content/translations");
    await expect(page.getByText(/Database EN\/RU fields only/i)).toBeVisible();
  });

  test("publishing center loads", async ({ page }) => {
    await page.goto("/admin/content/publishing");
    await expect(page.getByText(/Publication readiness/i)).toBeVisible();
  });

  test("revisions workspace loads", async ({ page }) => {
    await page.goto("/admin/content/revisions");
    await expect(page.getByText(/Includes CMS publishes/i)).toBeVisible();
  });
});